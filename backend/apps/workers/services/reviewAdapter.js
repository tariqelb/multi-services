// backend/apps/workers/services/reviewAdapter.js
//
// What the shared reviews need from Daily worker (main/services/reviews/reviewAdapter.md):
//   providers   workers (a worker profile)
//   contact     a job request answered, a call / WhatsApp from his page
//   deals       completed job requests (the client rates each chosen worker,
//               each chosen worker rates the client), and "I hired this
//               worker" (main ServiceDeal, the worker confirms)

import mongoose from "mongoose";

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerJobRequest from "../models/WorkerJobRequest.js";
import WorkerJobResponse from "../models/WorkerJobResponse.js";
import WorkerStatEvent from "../models/WorkerStatEvent.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));
const same = (a, b) => Boolean(a && b && String(a) === String(b));
const jobLink = (job) => `/daily-worker/jobs/${job._id}`;

/** What reviewerId may rate for a completed job (pure, tested), or null. */
export function jobTarget(job, reviewerId, workerUserId = null) {
    if (!job || job.status !== "completed") return null;
    const chosen = (job.chosenWorkers || []).map(String);
    const base = { title: job.title || "", link: jobLink(job), endedAt: job.statusChangedAt || job.updatedAt };
    if (same(job.userId, reviewerId)) {
        return workerUserId && chosen.includes(String(workerUserId)) ? { ...base, reviewedUser: workerUserId, role: "provider" } : null;
    }
    if (chosen.includes(String(reviewerId))) return { ...base, reviewedUser: job.userId, role: "client" };
    return null;
}

const workerName = (profile) => [profile.firstName, profile.lastName ? `${String(profile.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ");

export const workerReviewAdapter = {
    path: "/daily-worker/reviews",
    isProvider: async (userId) => Boolean(await WorkerProfile.exists({ userId })),
    profileLink: async (userId) => {
        const profile = await WorkerProfile.findOne({ userId }).select("_id").lean();
        return profile ? `/daily-worker/${profile._id}` : "";
    },
    publisherIds: () => WorkerProfile.distinct("userId"),
    profileIds: async (userIds) => new Map((await WorkerProfile.find({ userId: { $in: userIds } }).select("userId").lean()).map((profile) => [String(profile.userId), profile._id])),
    interacted: async (clientId, providerId) =>
        Boolean(
            (await WorkerJobResponse.exists({ requesterId: clientId, workerId: providerId })) ||
                (await WorkerStatEvent.exists({ kind: "contact", userId: clientId, ownerId: providerId }))
        ),
    dealSubject: async ({ type, id, reviewerId, body = {} }) => {
        if (type !== "job" || !isId(id)) return null;
        return jobTarget(await WorkerJobRequest.findById(id).lean(), reviewerId, body.userId);
    },
    pendingDeals: async (userId, { since }) => {
        const me = new mongoose.Types.ObjectId(String(userId));
        const jobs = await WorkerJobRequest.find({ status: "completed", statusChangedAt: { $gte: since }, $or: [{ userId: me }, { chosenWorkers: me }] })
            .select("userId chosenWorkers status statusChangedAt updatedAt title")
            .sort({ statusChangedAt: -1 })
            .limit(50)
            .lean();
        const items = [];
        for (const job of jobs) {
            const subject = { type: "job", id: String(job._id), title: job.title || "", link: jobLink(job) };
            if (same(job.userId, userId)) {
                for (const worker of job.chosenWorkers || []) items.push({ subject, reviewedUser: String(worker), role: "provider", endedAt: job.statusChangedAt });
            } else items.push({ subject, reviewedUser: String(job.userId), role: "client", endedAt: job.statusChangedAt });
        }
        return items;
    },
    // "I hired this worker" from his page (itemId = the worker profile).
    dealItem: async ({ itemType, itemId }) => {
        if (itemType !== "hire" || !isId(itemId)) return null;
        const profile = await WorkerProfile.findById(itemId).select("userId firstName lastName status").lean();
        if (!profile || profile.status === "blocked") return null;
        return { providerId: profile.userId, title: workerName(profile), link: `/daily-worker/${profile._id}`, kinds: ["job"], autoConfirm: false };
    },
};
