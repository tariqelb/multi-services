// backend/apps/driver/services/userHooks.js
// What the Driver service tells the main service about a user: admin
// counters, admin user page statistics, cleanup on account deletion, reviews.

import mongoose from "mongoose";

import { serviceReviewSummary } from "../../main/services/userReviews.js";
import DriverProfile from "../models/DriverProfile.js";
import { deleteReviewsOfUser, scopedReviews } from "../../main/services/reviews/reviewCore.js";
import { portfolio } from "../controllers/portfolio/portfolioController.js";
import RideOffer from "../models/RideOffer.js";
import RideMessage from "../models/RideMessage.js";
import RideRequest from "../models/RideRequest.js";
import SharedTrip from "../models/SharedTrip.js";
import DriverFavorite from "../models/DriverFavorite.js";
import { removeDriverProfile } from "../controllers/driverProfileController.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

export const userListDefaults = { driverProfile: 0, activeDriverProfile: 0, driverTrips: 0, driverRideRequests: 0 };

export const userActivity = {
    publisher: ["driverProfile", "driverTrips"],
    activePublisher: ["activeDriverProfile"],
    requests: ["driverRideRequests"],
};

export async function getUserListStats(userIds) {
    const ids = userIds.map(toObjectId);
    const [profiles, trips, requests] = await Promise.all([
        DriverProfile.find({ userId: { $in: ids } }).select("userId status").lean(),
        SharedTrip.aggregate([{ $match: { driverUserId: { $in: ids } } }, { $group: { _id: "$driverUserId", count: { $sum: 1 } } }]),
        RideRequest.aggregate([{ $match: { clientId: { $in: ids } } }, { $group: { _id: "$clientId", count: { $sum: 1 } } }]),
    ]);
    const byUser = new Map();
    const add = (id, values) => byUser.set(String(id), { ...byUser.get(String(id)), ...values });
    for (const profile of profiles) add(profile.userId, { driverProfile: 1, activeDriverProfile: profile.status === "active" ? 1 : 0 });
    for (const row of trips) add(row._id, { driverTrips: row.count });
    for (const row of requests) add(row._id, { driverRideRequests: row.count });
    return byUser;
}

export async function getUserDetailStats(userId) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return {};
    const id = toObjectId(userId);
    const [profile, requests, rides, trips, reviews] = await Promise.all([
        DriverProfile.findOne({ userId: id }).select("status baseCity serviceArea completedRides views").lean(),
        RideRequest.countDocuments({ clientId: id }),
        RideRequest.countDocuments({ driverUserId: id, rideStatus: "completed" }),
        SharedTrip.countDocuments({ driverUserId: id }),
        scopedReviews("driver", {}).countDocuments({ reviewedUser: id }),
    ]);
    return {
        driver: {
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            status: profile?.status || "",
            baseCity: profile?.baseCity || "",
            serviceArea: profile?.serviceArea || "",
            completedRides: rides,
            views: profile?.views || 0,
            rideRequests: requests,
            sharedTrips: trips,
            reviews,
        },
    };
}

export async function onUserDeleted(userId) {
    const id = toObjectId(userId);
    const profile = await DriverProfile.findOne({ userId: id }).lean();
    // Shared trips he drives are cancelled; he leaves the ones he joined.
    await SharedTrip.updateMany({ driverUserId: id, status: { $in: ["open", "full"] } }, { $set: { status: "cancelled" } });
    await SharedTrip.updateMany({ "passengers.userId": id }, { $pull: { passengers: { userId: id } } });
    // His open requests are cancelled; his pending prices withdrawn.
    await RideRequest.updateMany({ clientId: id, status: "open" }, { $set: { status: "cancelled", cancelledBy: "system" } });
    await RideOffer.updateMany({ driverUserId: id, status: "pending" }, { $set: { status: "withdrawn" } });
    await deleteReviewsOfUser(id, "driver");
    await portfolio.deleteUserItems(id);
    await DriverFavorite.deleteMany({ $or: [{ userId: id }, ...(profile ? [{ driverId: profile._id }] : [])] });
    await RideMessage.deleteMany({ $or: [{ clientId: id }, { driverUserId: id }] });
    if (profile) await removeDriverProfile(profile);
}

/** Reviews this user received in the Driver service (My account > Reviews). */
export const getUserReviews = (userId, options) => serviceReviewSummary("driver", userId, options);
