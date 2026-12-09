// backend/apps/transporter/services/reviewAdapter.js
//
// What the shared reviews need from Transporter (main/services/reviews/reviewAdapter.md):
//   providers   transporters (a transporter profile)
//   contact     a request sent to him, a price he sent, a message, a booking on his return trip
//   deals       delivered transports (the client rates the transporter, the
//               transporter rates the client)

import mongoose from "mongoose";

import TransporterProfile from "../models/TransporterProfile.js";
import TransportRequest from "../models/TransportRequest.js";
import TransportOffer from "../models/TransportOffer.js";
import TransportMessage from "../models/TransportMessage.js";
import TripBooking from "../models/TripBooking.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));
const same = (a, b) => Boolean(a && b && String(a) === String(b));
const timeOf = (times, key) => (times instanceof Map ? times.get(key) : times?.[key]);
const title = (request) => `${request.pickup?.city || ""} → ${request.destination?.city || ""}`.trim();

/** What reviewerId may rate for a transport (pure, tested), or null. */
export function transportTarget(request, reviewerId) {
    if (!request || request.jobStatus !== "delivered") return null;
    const link = `/transporter/requests/${request._id}`;
    const endedAt = timeOf(request.statusTimes, "delivered") || request.updatedAt;
    if (same(request.clientId, reviewerId)) return { reviewedUser: request.transporterUserId, role: "provider", title: title(request), link, endedAt, flag: "clientRated" };
    if (same(request.transporterUserId, reviewerId)) return { reviewedUser: request.clientId, role: "client", title: title(request), link, endedAt, flag: "transporterRated" };
    return null;
}

export const transporterReviewAdapter = {
    path: "/transporter/reviews",
    isProvider: async (userId) => Boolean(await TransporterProfile.exists({ userId })),
    profileLink: async (userId) => {
        const profile = await TransporterProfile.findOne({ userId }).select("_id").lean();
        return profile ? `/transporter/${profile._id}` : "";
    },
    publisherIds: () => TransporterProfile.distinct("userId"),
    profileIds: async (userIds) => new Map((await TransporterProfile.find({ userId: { $in: userIds } }).select("userId").lean()).map((profile) => [String(profile.userId), profile._id])),
    interacted: async (clientId, providerId) => {
        if (await TransportRequest.exists({ clientId, transporterUserId: providerId })) return true;
        if (await TransportMessage.exists({ clientId, transporterUserId: providerId })) return true;
        if (await TripBooking.exists({ clientId, transporterUserId: providerId })) return true;
        const offers = await TransportOffer.find({ transporterUserId: providerId }).select("requestId").limit(500).lean();
        if (offers.length && (await TransportRequest.exists({ _id: { $in: offers.map((offer) => offer.requestId) }, clientId }))) return true;
        const profile = await TransporterProfile.findOne({ userId: providerId }).select("_id").lean();
        return Boolean(profile && (await TransportRequest.exists({ clientId, directTransporterId: profile._id })));
    },
    dealSubject: async ({ type, id, reviewerId }) => {
        if (type !== "transport" || !isId(id)) return null;
        const request = await TransportRequest.findById(id).lean();
        const target = transportTarget(request, reviewerId);
        if (!target) return null;
        return { ...target, after: () => TransportRequest.updateOne({ _id: request._id }, { $set: { [target.flag]: true } }) };
    },
    pendingDeals: async (userId, { since }) => {
        const me = new mongoose.Types.ObjectId(String(userId));
        const jobs = await TransportRequest.find({
            jobStatus: "delivered",
            updatedAt: { $gte: since },
            $or: [
                { clientId: me, clientRated: { $ne: true } },
                { transporterUserId: me, transporterRated: { $ne: true } },
            ],
        })
            .select("clientId transporterUserId jobStatus statusTimes pickup destination updatedAt")
            .sort({ updatedAt: -1 })
            .limit(50)
            .lean();
        return jobs
            .map((job) => {
                const target = transportTarget(job, userId);
                return target && { subject: { type: "transport", id: String(job._id), title: target.title, link: target.link }, reviewedUser: String(target.reviewedUser), role: target.role, endedAt: target.endedAt };
            })
            .filter(Boolean);
    },
};
