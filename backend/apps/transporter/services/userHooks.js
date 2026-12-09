// backend/apps/transporter/services/userHooks.js
// What the Transporter service tells the main service about a user: admin
// counters, admin user page statistics, cleanup on account deletion, reviews.

import mongoose from "mongoose";

import { serviceReviewSummary } from "../../main/services/userReviews.js";
import TransporterProfile from "../models/TransporterProfile.js";
import { deleteReviewsOfUser, scopedReviews } from "../../main/services/reviews/reviewCore.js";
import { portfolio } from "../controllers/portfolio/portfolioController.js";
import TransporterSaved from "../models/TransporterSaved.js";
import TransportMessage from "../models/TransportMessage.js";
import TransportOffer from "../models/TransportOffer.js";
import TransportRequest from "../models/TransportRequest.js";
import TransportTrip from "../models/TransportTrip.js";
import TripAlert from "../models/TripAlert.js";
import TripBooking from "../models/TripBooking.js";
import { removeTransporterProfile } from "../controllers/transporterProfileController.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

export const userListDefaults = { transporterProfile: 0, activeTransporterProfile: 0, transportRequests: 0 };

export const userActivity = {
    publisher: ["transporterProfile"],
    activePublisher: ["activeTransporterProfile"],
    requests: ["transportRequests"],
};

export async function getUserListStats(userIds) {
    const ids = userIds.map(toObjectId);
    const [profiles, requests] = await Promise.all([
        TransporterProfile.find({ userId: { $in: ids } }).select("userId status").lean(),
        TransportRequest.aggregate([{ $match: { clientId: { $in: ids } } }, { $group: { _id: "$clientId", count: { $sum: 1 } } }]),
    ]);
    const byUser = new Map();
    const add = (id, values) => byUser.set(String(id), { ...byUser.get(String(id)), ...values });
    for (const profile of profiles) add(profile.userId, { transporterProfile: 1, activeTransporterProfile: profile.status === "active" ? 1 : 0 });
    for (const row of requests) add(row._id, { transportRequests: row.count });
    return byUser;
}

export async function getUserDetailStats(userId) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return {};
    const id = toObjectId(userId);
    const [trips, bookings] = await Promise.all([TransportTrip.countDocuments({ transporterUserId: id }), TripBooking.countDocuments({ clientId: id })]);
    const [profile, requests, jobs, reviews] = await Promise.all([
        TransporterProfile.findOne({ userId: id }).select("status baseCity serviceArea vehicle.type vehicle.capacityKg views").lean(),
        TransportRequest.countDocuments({ clientId: id }),
        TransportRequest.countDocuments({ transporterUserId: id, jobStatus: "delivered" }),
        scopedReviews("transporter", {}).countDocuments({ reviewedUser: id }),
    ]);
    return {
        transporter: {
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            status: profile?.status || "",
            baseCity: profile?.baseCity || "",
            serviceArea: profile?.serviceArea || "",
            vehicleType: profile?.vehicle?.type || "",
            capacityKg: profile?.vehicle?.capacityKg || 0,
            completedJobs: jobs,
            views: profile?.views || 0,
            transportRequests: requests,
            returnTrips: trips,
            tripBookings: bookings,
            reviews,
        },
    };
}

export async function onUserDeleted(userId) {
    const id = toObjectId(userId);
    const profile = await TransporterProfile.findOne({ userId: id }).lean();
    await TransportRequest.updateMany({ clientId: id, status: "open" }, { $set: { status: "cancelled", cancelledBy: "system" } });
    await TransportOffer.updateMany({ transporterUserId: id, status: "pending" }, { $set: { status: "withdrawn" } });
    await TripBooking.updateMany({ clientId: id, status: "pending" }, { $set: { status: "cancelled" } });
    await TripAlert.deleteMany({ userId: id });
    await TransportTrip.updateMany({ transporterUserId: id, status: { $in: ["open", "full"] } }, { $set: { status: "cancelled", repeatWeekly: false } });
    await deleteReviewsOfUser(id, "transporter");
    await portfolio.deleteUserItems(id);
    await TransporterSaved.deleteMany({ $or: [{ userId: id }, ...(profile ? [{ transporterId: profile._id }] : [])] });
    await TransportMessage.deleteMany({ $or: [{ clientId: id }, { transporterUserId: id }] });
    if (profile) await removeTransporterProfile(profile);
}

/** Reviews this user received in the Transporter service (My account > Reviews). */
export const getUserReviews = (userId, options) => serviceReviewSummary("transporter", userId, options);
