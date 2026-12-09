// backend/apps/courier/services/userHooks.js
// What the Courier service tells the main service about a user: admin
// counters, admin user page statistics, cleanup on account deletion, reviews.

import mongoose from "mongoose";

import { serviceReviewSummary } from "../../main/services/userReviews.js";
import CourierProfile from "../models/CourierProfile.js";
import { deleteReviewsOfUser, scopedReviews } from "../../main/services/reviews/reviewCore.js";
import { portfolio } from "../controllers/portfolio/portfolioController.js";
import CourierSaved from "../models/CourierSaved.js";
import DeliveryAddress from "../models/DeliveryAddress.js";
import DeliveryMessage from "../models/DeliveryMessage.js";
import DeliveryOffer from "../models/DeliveryOffer.js";
import DeliveryRequest from "../models/DeliveryRequest.js";
import { removeCourierProfile } from "../controllers/courierProfileController.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

export const userListDefaults = { courierProfile: 0, activeCourierProfile: 0, deliveryRequests: 0 };

export const userActivity = {
    publisher: ["courierProfile"],
    activePublisher: ["activeCourierProfile"],
    requests: ["deliveryRequests"],
};

export async function getUserListStats(userIds) {
    const ids = userIds.map(toObjectId);
    const [profiles, requests] = await Promise.all([
        CourierProfile.find({ userId: { $in: ids } }).select("userId status").lean(),
        DeliveryRequest.aggregate([{ $match: { clientId: { $in: ids } } }, { $group: { _id: "$clientId", count: { $sum: 1 } } }]),
    ]);
    const byUser = new Map();
    const add = (id, values) => byUser.set(String(id), { ...byUser.get(String(id)), ...values });
    for (const profile of profiles) add(profile.userId, { courierProfile: 1, activeCourierProfile: profile.status === "active" ? 1 : 0 });
    for (const row of requests) add(row._id, { deliveryRequests: row.count });
    return byUser;
}

export async function getUserDetailStats(userId) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return {};
    const id = toObjectId(userId);
    const [profile, requests, jobs, reviews] = await Promise.all([
        CourierProfile.findOne({ userId: id }).select("status baseCity serviceArea vehicle.type vehicle.capacityKg views").lean(),
        DeliveryRequest.countDocuments({ clientId: id }),
        DeliveryRequest.countDocuments({ courierUserId: id, jobStatus: "delivered" }),
        scopedReviews("courier", {}).countDocuments({ reviewedUser: id }),
    ]);
    return {
        courier: {
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            status: profile?.status || "",
            baseCity: profile?.baseCity || "",
            serviceArea: profile?.serviceArea || "",
            vehicleType: profile?.vehicle?.type || "",
            capacityKg: profile?.vehicle?.capacityKg || 0,
            completedJobs: jobs,
            views: profile?.views || 0,
            deliveryRequests: requests,
            reviews,
        },
    };
}

export async function onUserDeleted(userId) {
    const id = toObjectId(userId);
    const profile = await CourierProfile.findOne({ userId: id }).lean();
    await DeliveryRequest.updateMany({ clientId: id, status: "open" }, { $set: { status: "cancelled", cancelledBy: "system" } });
    await DeliveryOffer.updateMany({ courierUserId: id, status: "pending" }, { $set: { status: "withdrawn" } });
    await deleteReviewsOfUser(id, "courier");
    await portfolio.deleteUserItems(id);
    await CourierSaved.deleteMany({ $or: [{ userId: id }, ...(profile ? [{ courierId: profile._id }] : [])] });
    await DeliveryMessage.deleteMany({ $or: [{ clientId: id }, { courierUserId: id }] });
    await DeliveryAddress.deleteMany({ userId: id });
    if (profile) await removeCourierProfile(profile);
}

/** Reviews this user received in the Courier service (My account > Reviews). */
export const getUserReviews = (userId, options) => serviceReviewSummary("courier", userId, options);
