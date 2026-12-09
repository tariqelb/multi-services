// backend/apps/courier/services/reviewAdapter.js
//
// What the shared reviews need from Courier (main/services/reviews/reviewAdapter.md):
//   providers   couriers (a courier profile)
//   contact     a request sent to him, a price he sent, a message
//   deals       delivered deliveries (the client rates the courier, the
//               courier rates the client)

import mongoose from "mongoose";

import CourierProfile from "../models/CourierProfile.js";
import DeliveryRequest from "../models/DeliveryRequest.js";
import DeliveryOffer from "../models/DeliveryOffer.js";
import DeliveryMessage from "../models/DeliveryMessage.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));
const same = (a, b) => Boolean(a && b && String(a) === String(b));
const timeOf = (times, key) => (times instanceof Map ? times.get(key) : times?.[key]);
const title = (request) => `${request.pickup?.city || ""} → ${request.destination?.city || ""}`.trim();

/** What reviewerId may rate for a delivery (pure, tested), or null. */
export function deliveryTarget(request, reviewerId) {
    if (!request || request.jobStatus !== "delivered") return null;
    const link = `/delivery-man/requests/${request._id}`;
    const endedAt = timeOf(request.statusTimes, "delivered") || request.updatedAt;
    if (same(request.clientId, reviewerId)) return { reviewedUser: request.courierUserId, role: "provider", title: title(request), link, endedAt, flag: "clientRated" };
    if (same(request.courierUserId, reviewerId)) return { reviewedUser: request.clientId, role: "client", title: title(request), link, endedAt, flag: "courierRated" };
    return null;
}

export const courierReviewAdapter = {
    path: "/delivery-man/reviews",
    isProvider: async (userId) => Boolean(await CourierProfile.exists({ userId })),
    profileLink: async (userId) => {
        const profile = await CourierProfile.findOne({ userId }).select("_id").lean();
        return profile ? `/delivery-man/${profile._id}` : "";
    },
    publisherIds: () => CourierProfile.distinct("userId"),
    profileIds: async (userIds) => new Map((await CourierProfile.find({ userId: { $in: userIds } }).select("userId").lean()).map((profile) => [String(profile.userId), profile._id])),
    interacted: async (clientId, providerId) => {
        if (await DeliveryRequest.exists({ clientId, courierUserId: providerId })) return true;
        if (await DeliveryMessage.exists({ clientId, courierUserId: providerId })) return true;
        const offers = await DeliveryOffer.find({ courierUserId: providerId }).select("requestId").limit(500).lean();
        if (offers.length && (await DeliveryRequest.exists({ _id: { $in: offers.map((offer) => offer.requestId) }, clientId }))) return true;
        const profile = await CourierProfile.findOne({ userId: providerId }).select("_id").lean();
        return Boolean(profile && (await DeliveryRequest.exists({ clientId, directCourierId: profile._id })));
    },
    dealSubject: async ({ type, id, reviewerId }) => {
        if (type !== "delivery" || !isId(id)) return null;
        const request = await DeliveryRequest.findById(id).lean();
        const target = deliveryTarget(request, reviewerId);
        if (!target) return null;
        return { ...target, after: () => DeliveryRequest.updateOne({ _id: request._id }, { $set: { [target.flag]: true } }) };
    },
    pendingDeals: async (userId, { since }) => {
        const me = new mongoose.Types.ObjectId(String(userId));
        const jobs = await DeliveryRequest.find({
            jobStatus: "delivered",
            updatedAt: { $gte: since },
            $or: [
                { clientId: me, clientRated: { $ne: true } },
                { courierUserId: me, courierRated: { $ne: true } },
            ],
        })
            .select("clientId courierUserId jobStatus statusTimes pickup destination updatedAt")
            .sort({ updatedAt: -1 })
            .limit(50)
            .lean();
        return jobs
            .map((job) => {
                const target = deliveryTarget(job, userId);
                return target && { subject: { type: "delivery", id: String(job._id), title: target.title, link: target.link }, reviewedUser: String(target.reviewedUser), role: target.role, endedAt: target.endedAt };
            })
            .filter(Boolean);
    },
};
