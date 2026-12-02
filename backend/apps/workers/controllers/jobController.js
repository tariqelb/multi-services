// backend/apps/workers/controllers/jobController.js
//
// Job requests to daily workers.
//   POST   /api/workers/jobs                    post a request (multipart: data + photos, audio, document)
//   GET    /api/workers/jobs/mine               my requests (client) with reply counts
//   GET    /api/workers/jobs/for-me             open requests matching my worker profile
//   GET    /api/workers/jobs/:id                one request (client: + replies; chosen worker: + contact)
//   POST   /api/workers/jobs/:id/respond        worker: { decision: interested|declined, message, price, priceType, availableFrom }
//   POST   /api/workers/jobs/:id/choose/:responseId   client chooses a worker (he gets the contact)
//   PATCH  /api/workers/jobs/:id/status         client: { status: open|filled|completed|cancelled }
//   DELETE /api/workers/jobs/:id                client deletes his request

import mongoose from "mongoose";

import WorkerJobRequest from "../models/WorkerJobRequest.js";
import WorkerJobResponse from "../models/WorkerJobResponse.js";
import WorkerProfile from "../models/WorkerProfile.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { isRequesterAdmin } from "../../main/services/accountStatus.js";
import { createMediaUpload } from "../../main/middleware/mediaUpload.js";
import { OTHER_TRADE } from "../data/workerTrades.js";
import { JOB_TRANSITIONS, MAX_NEW_PER_DAY, MAX_OPEN_REQUESTS, OPEN_DAYS } from "../utils/jobOptions.js";
import { buildJobRequest, buildJobResponse, canMove } from "../utils/jobValidation.js";
import { escapeRegex } from "../utils/workerValidation.js";
import { isAvailableNow } from "../utils/workerValidation.js";
import {
    notifyChosenWorker,
    notifyClientOfResponse,
    notifyJobRecipients,
    notifyOthers,
    notifyRequestUpdated,
    requestMatchesProfile,
} from "../services/jobNotifier.js";

export const jobMedia = createMediaUpload({ folder: "multi-services/worker-jobs" });

const isId = (value) => /^[a-f\d]{24}$/i.test(String(value || "")) && mongoose.Types.ObjectId.isValid(String(value));
const same = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors, message = "Please check the highlighted fields.") => res.status(400).json({ success: false, message, errors });
const ioOf = (req) => req.app?.get?.("io");
const inBackground = (label, promise) => promise.catch((error) => console.error(`[Workers] ${label}:`, error));

const file = (item) => (item ? { path: item.path, name: item.name || "", size: item.size || 0, duration: item.duration ?? null } : null);

/** A request as pages see it. Private parts (address, map, contact) only for full = true. */
export function toJobView(request, { full = false, client = null, counts = null, viewerResponse = null } = {}) {
    if (!request) return null;
    return {
        id: String(request._id),
        userId: String(request.userId),
        trade: request.trade,
        customTrade: request.customTrade || "",
        specialty: request.specialty || "",
        title: request.title,
        description: request.description || "",
        city: request.city,
        neighborhood: request.neighborhood || "",
        address: full ? request.address || "" : "",
        mapLink: full ? request.mapLink || "" : "",
        hasPrivateLocation: Boolean(request.address || request.mapLink),
        dateMode: request.dateMode,
        date: request.date,
        timeOfDay: request.timeOfDay,
        duration: request.duration,
        days: request.days,
        workersNeeded: request.workersNeeded,
        budgetType: request.budgetType,
        budget: request.budget ?? null,
        materials: request.materials,
        photos: (request.photos || []).map(file),
        audio: file(request.audio),
        document: file(request.document),
        status: request.status,
        statusChangedAt: request.statusChangedAt,
        expiresAt: request.expiresAt,
        chosenCount: (request.chosenWorkers || []).length,
        notifiedCount: request.notifiedCount || 0,
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
        client: client
            ? {
                  firstName: client.firstName || "",
                  // Full name for the client himself and the chosen worker; initial for the others.
                  lastName: full ? client.lastName || "" : client.lastName ? `${String(client.lastName).charAt(0)}.` : "",
                  profileImage: client.profileImage || "",
                  ...(full && client.contact ? { contact: client.contact } : {}),
              }
            : null,
        ...(counts ? { counts } : {}),
        ...(viewerResponse ? { myResponse: viewerResponse } : {}),
    };
}

export const toResponseView = (response) =>
    response && {
        id: String(response._id),
        decision: response.decision,
        message: response.message || "",
        price: response.price ?? null,
        priceType: response.priceType,
        availableFrom: response.availableFrom,
        status: response.status,
        createdAt: response.createdAt,
    };

const CONTACT_REQUIRED = "Verify your phone or WhatsApp number in Settings before posting: the worker you choose needs a way to reach you.";

/* --------------------------------------------------
   Post
-------------------------------------------------- */

export function readJobBody(req) {
    const raw = req.body?.data;
    if (typeof raw === "string") {
        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    }
    return req.body || {};
}

export async function createJobRequest(req, res) {
    let media = null;
    try {
        const body = readJobBody(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });

        // The voice note can replace the description (only a real uploaded file counts).
        const { data, errors } = buildJobRequest({ ...body, hasAudio: Boolean(req.files?.audio?.length) });
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        const { contactVerified } = contactFromOwner(user);
        if (!contactVerified.phone && !contactVerified.whatsapp) {
            return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });
        }

        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const [today, open] = await Promise.all([
            WorkerJobRequest.countDocuments({ userId: req.user.userId, createdAt: { $gte: since } }),
            WorkerJobRequest.countDocuments({ userId: req.user.userId, status: "open" }),
        ]);
        if (today >= MAX_NEW_PER_DAY) return res.status(429).json({ success: false, message: `You can post up to ${MAX_NEW_PER_DAY} requests a day.` });
        if (open >= MAX_OPEN_REQUESTS) {
            return res.status(429).json({ success: false, message: `You already have ${MAX_OPEN_REQUESTS} open requests. Close one first.` });
        }

        try {
            media = await jobMedia.uploadAll(req.files || {});
        } catch (error) {
            return badRequest(res, { [error.field || "files"]: error.message }, error.message);
        }

        const request = await WorkerJobRequest.create({ ...data, ...media, userId: req.user.userId });
        media = null;

        inBackground("Job notifications", notifyJobRecipients(request.toObject(), ioOf(req)));

        return res.status(201).json({ success: true, message: "Your request is posted.", request: toJobView(request.toObject(), { full: true }) });
    } catch (error) {
        if (media) await jobMedia.deleteAll(media);
        console.error("[Workers] Job create error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your request." });
    }
}

/* --------------------------------------------------
   Lists
-------------------------------------------------- */

export async function listMyJobRequests(req, res) {
    try {
        const requests = await WorkerJobRequest.find({ userId: req.user.userId }).sort({ createdAt: -1 }).limit(100).lean();
        const ids = requests.map((request) => request._id);
        const rows = ids.length
            ? await WorkerJobResponse.aggregate([
                  { $match: { requestId: { $in: ids }, decision: "interested" } },
                  { $group: { _id: "$requestId", interested: { $sum: 1 }, unread: { $sum: { $cond: [{ $eq: ["$readAt", null] }, 1, 0] } } } },
              ])
            : [];
        const counts = new Map(rows.map((row) => [String(row._id), { interested: row.interested, unread: row.unread }]));
        return res.status(200).json({
            success: true,
            requests: requests.map((request) => toJobView(request, { full: true, counts: counts.get(String(request._id)) || { interested: 0, unread: 0 } })),
        });
    } catch (error) {
        console.error("[Workers] My jobs error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your requests." });
    }
}

/** MongoDB filter of open requests a worker profile can see (city part; trade checked again in JS). */
export function forMeFilter(profile, now = new Date()) {
    const filter = {
        status: "open",
        expiresAt: { $gt: now },
        userId: { $ne: profile.userId },
        $or: [{ trade: { $in: (profile.trades || []).filter((trade) => trade !== OTHER_TRADE) } }, { trade: OTHER_TRADE }],
    };
    if (profile.coverage !== "morocco") {
        const cities = [...new Set([profile.baseCity, ...(profile.cities || [])].filter(Boolean))];
        filter.city = { $in: cities.map((city) => new RegExp(`^${escapeRegex(city)}$`, "i")) };
    }
    return filter;
}

export async function listJobsForMe(req, res) {
    try {
        const profile = await WorkerProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return res.status(200).json({ success: true, hasProfile: false, requests: [] });

        const now = new Date();
        const candidates = await WorkerJobRequest.find(forMeFilter(profile, now)).sort({ createdAt: -1 }).limit(200).lean();
        // Same trade rule as the notifications (availability does not hide jobs here).
        const visible = { ...profile, status: "active", jobAlerts: { enabled: true }, availability: { status: "available" } };
        const matching = candidates.filter((request) => requestMatchesProfile(request, visible, now));

        const responses = matching.length
            ? await WorkerJobResponse.find({ requestId: { $in: matching.map((request) => request._id) }, workerId: req.user.userId }).lean()
            : [];
        const mine = new Map(responses.map((response) => [String(response.requestId), response]));
        const showDeclined = req.query.declined === "true";

        return res.status(200).json({
            success: true,
            hasProfile: true,
            profileActive: profile.status === "active",
            jobAlerts: profile.jobAlerts || { enabled: true, frequency: "instant", notification: true, email: true },
            requests: matching
                .filter((request) => showDeclined || mine.get(String(request._id))?.decision !== "declined")
                .map((request) => toJobView(request, { viewerResponse: toResponseView(mine.get(String(request._id))) })),
        });
    } catch (error) {
        console.error("[Workers] Jobs for me error:", error);
        return res.status(500).json({ success: false, message: "Unable to load job requests." });
    }
}

/* --------------------------------------------------
   One request
-------------------------------------------------- */

async function loadRequest(req, res) {
    if (!isId(req.params.id)) {
        res.status(400).json({ success: false, message: "Invalid request ID." });
        return null;
    }
    const request = await WorkerJobRequest.findById(req.params.id).lean();
    if (!request) {
        res.status(404).json({ success: false, message: "Request not found." });
        return null;
    }
    return request;
}

/** Replies the client sees: worker name, photo, trades and experience for this trade. */
async function responsesForClient(request) {
    const responses = await WorkerJobResponse.find({ requestId: request._id, decision: "interested" }).sort({ createdAt: 1 }).lean();
    if (!responses.length) return [];
    const [profiles, users] = await Promise.all([
        WorkerProfile.find({ userId: { $in: responses.map((response) => response.workerId) } }).lean(),
        User.find({ _id: { $in: responses.map((response) => response.workerId) } }).select(OWNER_CONTACT_FIELDS).lean(),
    ]);
    const profileOf = new Map(profiles.map((profile) => [String(profile.userId), profile]));
    const userOf = new Map(users.map((user) => [String(user._id), user]));

    return responses.map((response) => {
        const profile = profileOf.get(String(response.workerId));
        const user = userOf.get(String(response.workerId));
        const offer = profile?.offers?.find((item) => item.trade === request.trade) || profile?.offers?.[0];
        const chosen = response.status === "chosen";
        const contact = chosen && user ? contactFromOwner(user) : null;
        return {
            ...toResponseView(response),
            worker: {
                userId: String(response.workerId),
                profileId: profile ? String(profile._id) : "",
                firstName: profile?.firstName || user?.firstName || "",
                lastName: profile?.lastName || user?.lastName || "",
                gender: profile?.gender || "",
                profileImage: user?.profileImage || "",
                baseCity: profile?.baseCity || "",
                trade: offer?.trade || "",
                customTrade: offer?.customTrade || "",
                experienceYears: offer?.experienceYears ?? null,
                priceType: offer?.priceType || "",
                profilePrice: offer?.price ?? null,
                availableNow: profile ? isAvailableNow(profile.availability) : false,
                // The client sees the worker's numbers once he chose him.
                ...(contact ? { contact: { phone: contact.phone, whatsappNumber: contact.whatsappNumber } } : {}),
            },
        };
    });
}

export async function getJobRequest(req, res) {
    try {
        const request = await loadRequest(req, res);
        if (!request) return;
        const viewerId = req.user.userId;
        const owner = same(request.userId, viewerId);
        const admin = !owner && (await isRequesterAdmin(req));

        const clientUser = await User.findById(request.userId).select(OWNER_CONTACT_FIELDS).lean();
        const client = clientUser && { ...clientUser, contact: (({ phone, whatsappNumber }) => ({ phone, whatsappNumber }))(contactFromOwner(clientUser)) };

        if (owner || admin) {
            // The client opens his request: replies are read.
            if (owner) WorkerJobResponse.updateMany({ requestId: request._id, readAt: null }, { $set: { readAt: new Date() } }).catch(() => {});
            return res.status(200).json({
                success: true,
                role: owner ? "owner" : "admin",
                request: toJobView(request, { full: true, client }),
                responses: await responsesForClient(request),
            });
        }

        // Workers: a reply of mine, or an open request matching my profile.
        const [response, profile] = await Promise.all([
            WorkerJobResponse.findOne({ requestId: request._id, workerId: viewerId }).lean(),
            WorkerProfile.findOne({ userId: viewerId }).lean(),
        ]);
        if (!response && !profile) {
            return res.status(403).json({ success: false, code: "WORKER_PROFILE_REQUIRED", message: "Only workers can see job requests. Publish your worker profile first." });
        }
        if (!response && request.status !== "open") {
            return res.status(404).json({ success: false, message: "This request is closed." });
        }
        const chosen = response?.status === "chosen";
        return res.status(200).json({
            success: true,
            role: "worker",
            matches: Boolean(profile) && requestMatchesProfile(request, { ...profile, status: "active", jobAlerts: { enabled: true }, availability: { status: "available" } }),
            request: toJobView(request, { full: chosen, client, viewerResponse: toResponseView(response) }),
        });
    } catch (error) {
        console.error("[Workers] Job details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this request." });
    }
}

/* --------------------------------------------------
   Worker answer
-------------------------------------------------- */

export async function respondToJob(req, res) {
    try {
        const request = await loadRequest(req, res);
        if (!request) return;
        if (same(request.userId, req.user.userId)) return res.status(400).json({ success: false, message: "You cannot answer your own request." });
        if (request.status !== "open") return res.status(409).json({ success: false, message: "This request is no longer open." });

        const profile = await WorkerProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile || profile.status !== "active") {
            return res.status(403).json({ success: false, code: "WORKER_PROFILE_REQUIRED", message: "Publish your worker profile (online) to answer job requests." });
        }

        const { data, errors } = buildJobResponse(req.body || {});
        if (Object.keys(errors).length) return badRequest(res, errors);

        const existing = await WorkerJobResponse.findOne({ requestId: request._id, workerId: req.user.userId });
        if (existing?.status === "chosen") return res.status(409).json({ success: false, message: "The client already chose you for this job." });

        const before = existing?.decision === "interested" ? answerOf(existing) : null;
        const fields =
            data.decision === "declined"
                ? { decision: "declined", message: "", price: null, availableFrom: null }
                : { ...data, readAt: existing?.decision === "interested" ? existing.readAt : null };
        const response = existing || new WorkerJobResponse({ requestId: request._id, requesterId: request.userId, workerId: req.user.userId });
        response.set({ ...fields, workerProfileId: profile._id });
        await response.save();

        // Tell the client about a new "interested", or a changed one (not about refusals).
        const isNew = data.decision === "interested" && !before;
        const isUpdate = data.decision === "interested" && before && before !== answerOf(response);
        if (isNew || isUpdate) {
            inBackground(
                "Response notification",
                notifyClientOfResponse({
                    request,
                    worker: { firstName: profile.firstName, lastName: profile.lastName },
                    responseId: response._id,
                    updated: Boolean(isUpdate),
                    io: ioOf(req),
                })
            );
        }

        return res.status(200).json({ success: true, response: toResponseView(response.toObject()) });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already answered this request." });
        console.error("[Workers] Job respond error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your answer." });
    }
}

/** What the client reads in an answer (to know if it changed). */
export const answerOf = (response) =>
    JSON.stringify([
        response.message || "",
        response.price ?? null,
        response.priceType || "job",
        response.availableFrom ? new Date(response.availableFrom).toISOString().slice(0, 10) : null,
    ]);

/* --------------------------------------------------
   Client actions
-------------------------------------------------- */

/**
 * Files after an edit: the kept ones (by path) + the new ones.
 * keep: { photos: [path], audio: bool, document: bool }
 */
export function mergeMedia(previous, keep = {}, uploaded = {}) {
    const keepPhotos = new Set(Array.isArray(keep.photos) ? keep.photos.map(String) : []);
    const photos = [...(previous.photos || []).filter((photo) => keepPhotos.has(photo.path)), ...(uploaded.photos || [])];
    const audio = uploaded.audio || (keep.audio ? previous.audio || null : null);
    const document = uploaded.document || (keep.document ? previous.document || null : null);
    const removed = [
        ...(previous.photos || []).filter((photo) => !keepPhotos.has(photo.path)),
        previous.audio && audio !== previous.audio ? previous.audio : null,
        previous.document && document !== previous.document ? previous.document : null,
    ].filter(Boolean);
    return { media: { photos, audio, document }, removed };
}

const WHERE_WHEN = ["trade", "customTrade", "city", "dateMode", "date"];
const changedWhereWhen = (before, after) =>
    WHERE_WHEN.some((key) => String(before[key] instanceof Date ? before[key].toISOString() : before[key] ?? "") !== String(after[key] instanceof Date ? after[key].toISOString() : after[key] ?? ""));

async function loadOwnRequest(req, res) {
    const request = await loadRequest(req, res);
    if (!request) return null;
    if (!same(request.userId, req.user.userId)) {
        res.status(403).json({ success: false, message: "This is not your request." });
        return null;
    }
    return request;
}

export async function chooseWorker(req, res) {
    try {
        const request = await loadOwnRequest(req, res);
        if (!request) return;
        if (!["open", "filled"].includes(request.status)) return res.status(409).json({ success: false, message: "Reopen the request to choose a worker." });
        if (!isId(req.params.responseId)) return res.status(400).json({ success: false, message: "Invalid answer ID." });

        const response = await WorkerJobResponse.findOne({ _id: req.params.responseId, requestId: request._id, decision: "interested" });
        if (!response) return res.status(404).json({ success: false, message: "Answer not found." });
        if (response.status === "chosen") return res.status(200).json({ success: true, status: request.status, response: toResponseView(response.toObject()) });

        response.status = "chosen";
        response.chosenAt = new Date();
        await response.save();

        const chosenWorkers = [...new Set([...(request.chosenWorkers || []).map(String), String(response.workerId)])];
        const filled = request.status === "open" && chosenWorkers.length >= (request.workersNeeded || 1);
        const update = { chosenWorkers, ...(filled ? { status: "filled", statusChangedAt: new Date() } : {}) };
        await WorkerJobRequest.updateOne({ _id: request._id }, { $set: update });

        const client = await User.findById(request.userId).select(OWNER_CONTACT_FIELDS).lean();
        const contact = contactFromOwner(client);
        const io = ioOf(req);
        inBackground(
            "Chosen notification",
            notifyChosenWorker({ request, client, contact: { phone: contact.phone, whatsappNumber: contact.whatsappNumber }, workerId: response.workerId, io })
        );
        if (filled) inBackground("Filled notifications", notifyOthers({ request, kind: "filled", io }));

        return res.status(200).json({ success: true, status: filled ? "filled" : request.status, response: toResponseView(response.toObject()) });
    } catch (error) {
        console.error("[Workers] Choose error:", error);
        return res.status(500).json({ success: false, message: "Unable to choose this worker." });
    }
}

/** PATCH /jobs/:id — the client edits his open request (same form, multipart). */
export async function updateJobRequest(req, res) {
    let uploaded = null;
    try {
        const request = await loadOwnRequest(req, res);
        if (!request) return;
        if (request.status !== "open") return res.status(409).json({ success: false, message: "Only an open request can be edited." });

        const body = readJobBody(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const keep = body.keep && typeof body.keep === "object" ? body.keep : {};
        const keptAudio = Boolean(keep.audio && request.audio);
        const { data, errors } = buildJobRequest({ ...body, hasAudio: Boolean(req.files?.audio?.length) || keptAudio });
        if (Object.keys(errors).length) return badRequest(res, errors);

        const keptPhotos = (request.photos || []).filter((photo) => (keep.photos || []).includes(photo.path)).length;
        if (keptPhotos + (req.files?.photos?.length || 0) > 4) return badRequest(res, { photos: "Up to 4 photos." }, "Up to 4 photos.");

        try {
            uploaded = await jobMedia.uploadAll(req.files || {});
        } catch (error) {
            return badRequest(res, { [error.field || "files"]: error.message }, error.message);
        }
        const { media, removed } = mergeMedia(request, keep, uploaded);

        await WorkerJobRequest.updateOne({ _id: request._id }, { $set: { ...data, ...media } });
        uploaded = null;
        if (removed.length) await jobMedia.deleteFiles(removed);

        const updated = await WorkerJobRequest.findById(request._id).lean();
        const io = ioOf(req);
        // Workers who answered are told; if the trade, city or date changed, newly matching workers are notified.
        inBackground("Request updated notifications", notifyRequestUpdated({ request: updated, io }));
        if (changedWhereWhen(request, updated)) {
            const answered = await WorkerJobResponse.find({ requestId: request._id }).distinct("workerId");
            inBackground("Job notifications", notifyJobRecipients({ ...updated, excludeUserIds: answered }, io));
        }

        return res.status(200).json({ success: true, message: "Your request is updated.", request: toJobView(updated, { full: true }) });
    } catch (error) {
        if (uploaded) await jobMedia.deleteAll(uploaded);
        console.error("[Workers] Job update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update your request." });
    }
}

export async function setJobStatus(req, res) {
    try {
        const request = await loadOwnRequest(req, res);
        if (!request) return;
        const to = String(req.body?.status || "");
        if (!canMove(JOB_TRANSITIONS, request.status, to)) {
            return res.status(400).json({ success: false, message: `A ${request.status} request cannot become ${to || "that"}.` });
        }

        const now = new Date();
        const update = { status: to, statusChangedAt: now };
        if (to === "open" && request.expiresAt <= now) {
            if (request.dateMode === "date") {
                return res.status(400).json({ success: false, message: "The job date has passed: post a new request with a new date." });
            }
            const until = new Date(now);
            until.setUTCDate(until.getUTCDate() + OPEN_DAYS);
            update.expiresAt = until;
        }
        await WorkerJobRequest.updateOne({ _id: request._id }, { $set: update });

        if (to === "filled" || to === "cancelled") inBackground("Status notifications", notifyOthers({ request, kind: to, io: ioOf(req) }));
        return res.status(200).json({ success: true, status: to, expiresAt: update.expiresAt || request.expiresAt });
    } catch (error) {
        console.error("[Workers] Job status error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the status." });
    }
}

/** Delete a request, its answers and its files (client, admin, account deletion). */
export async function removeJobRequest(request) {
    await WorkerJobResponse.deleteMany({ requestId: request._id });
    await WorkerJobRequest.deleteOne({ _id: request._id });
    await jobMedia.deleteAll({ photos: request.photos, audio: request.audio, document: request.document });
}

export async function deleteJobRequest(req, res) {
    try {
        const request = await loadOwnRequest(req, res);
        if (!request) return;
        if (request.status === "open") inBackground("Cancel notifications", notifyOthers({ request, kind: "cancelled", io: ioOf(req) }));
        await removeJobRequest(request);
        return res.status(200).json({ success: true, message: "Your request is deleted." });
    } catch (error) {
        console.error("[Workers] Job delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete this request." });
    }
}

/* --------------------------------------------------
   Worker settings: job alerts
-------------------------------------------------- */

export async function setMyJobAlerts(req, res) {
    try {
        const body = req.body || {};
        const update = {};
        if (body.enabled !== undefined) update["jobAlerts.enabled"] = Boolean(body.enabled);
        if (["instant", "daily"].includes(body.frequency)) update["jobAlerts.frequency"] = body.frequency;
        if (body.notification !== undefined) update["jobAlerts.notification"] = Boolean(body.notification);
        if (body.email !== undefined) update["jobAlerts.email"] = Boolean(body.email);
        if (!Object.keys(update).length) return res.status(400).json({ success: false, message: "Nothing to change." });

        const profile = await WorkerProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your worker profile first." });
        return res.status(200).json({ success: true, jobAlerts: profile.jobAlerts });
    } catch (error) {
        console.error("[Workers] Job alerts error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your settings." });
    }
}
