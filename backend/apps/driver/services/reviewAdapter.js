// backend/apps/driver/services/reviewAdapter.js
//
// What the shared reviews need from Taxi driver (main/services/reviews/reviewAdapter.md):
//   providers   taxi drivers (a driver profile)
//   contact     a ride asked to him, a message, a seat on one of his trips
//   deals       finished rides (both sides) and finished shared trips
//               (passenger -> driver, driver -> each passenger)

import mongoose from "mongoose";

import DriverProfile from "../models/DriverProfile.js";
import RideRequest from "../models/RideRequest.js";
import RideMessage from "../models/RideMessage.js";
import SharedTrip from "../models/SharedTrip.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));
const same = (a, b) => Boolean(a && b && String(a) === String(b));
const timeOf = (times, key) => (times instanceof Map ? times.get(key) : times?.[key]);
const rideTitle = (ride) => `${ride.pickup?.city || ""} → ${ride.destination?.city || ""}`.trim();
const tripTitle = (trip) => `${trip.fromCity || ""} → ${trip.toCity || ""}`.trim();

/** What reviewerId may rate for a ride (pure, tested), or null. */
export function rideTarget(ride, reviewerId) {
    if (!ride || ride.rideStatus !== "completed") return null;
    const link = `/driver/rides/${ride._id}`;
    const endedAt = timeOf(ride.statusTimes, "completed") || ride.updatedAt;
    if (same(ride.clientId, reviewerId)) return { reviewedUser: ride.driverUserId, role: "provider", title: rideTitle(ride), link, endedAt, flag: "clientRated" };
    if (same(ride.driverUserId, reviewerId)) return { reviewedUser: ride.clientId, role: "client", title: rideTitle(ride), link, endedAt, flag: "driverRated" };
    return null;
}

/** What reviewerId may rate for a shared trip (pure, tested), or null. */
export function tripTarget(trip, reviewerId, passengerUserId = null) {
    if (!trip || trip.status !== "completed") return null;
    const link = `/driver/trips/${trip._id}`;
    const passengers = trip.passengers || [];
    if (passengers.some((passenger) => same(passenger.userId, reviewerId))) {
        return { reviewedUser: trip.driverUserId, role: "provider", title: tripTitle(trip), link, endedAt: trip.departureAt };
    }
    if (same(trip.driverUserId, reviewerId)) {
        const target = passengers.find((passenger) => same(passenger.userId, passengerUserId));
        return target ? { reviewedUser: target.userId, role: "client", title: tripTitle(trip), link, endedAt: trip.departureAt } : null;
    }
    return null;
}

export const driverReviewAdapter = {
    path: "/driver/reviews",
    isProvider: async (userId) => Boolean(await DriverProfile.exists({ userId })),
    profileLink: async (userId) => {
        const profile = await DriverProfile.findOne({ userId }).select("_id").lean();
        return profile ? `/driver/${profile._id}` : "";
    },
    publisherIds: () => DriverProfile.distinct("userId"),
    profileIds: async (userIds) => new Map((await DriverProfile.find({ userId: { $in: userIds } }).select("userId").lean()).map((profile) => [String(profile.userId), profile._id])),
    interacted: async (clientId, providerId) =>
        Boolean(
            (await RideRequest.exists({ clientId, driverUserId: providerId })) ||
                (await RideMessage.exists({ clientId, driverUserId: providerId })) ||
                (await SharedTrip.exists({ driverUserId: providerId, "passengers.userId": clientId }))
        ),
    dealSubject: async ({ type, id, reviewerId, body = {} }) => {
        if (!isId(id)) return null;
        if (type === "ride") {
            const ride = await RideRequest.findById(id).lean();
            const target = rideTarget(ride, reviewerId);
            if (!target) return null;
            return { ...target, after: () => RideRequest.updateOne({ _id: ride._id }, { $set: { [target.flag]: true } }) };
        }
        if (type === "trip") return tripTarget(await SharedTrip.findById(id).lean(), reviewerId, body.userId);
        return null;
    },
    pendingDeals: async (userId, { since }) => {
        const me = new mongoose.Types.ObjectId(String(userId));
        const [rides, trips] = await Promise.all([
            RideRequest.find({
                rideStatus: "completed",
                updatedAt: { $gte: since },
                $or: [
                    { clientId: me, clientRated: { $ne: true } },
                    { driverUserId: me, driverRated: { $ne: true } },
                ],
            })
                .select("clientId driverUserId rideStatus statusTimes pickup destination updatedAt")
                .sort({ updatedAt: -1 })
                .limit(50)
                .lean(),
            SharedTrip.find({ status: "completed", departureAt: { $gte: since }, $or: [{ driverUserId: me }, { "passengers.userId": me }] })
                .select("driverUserId passengers status fromCity toCity departureAt")
                .sort({ departureAt: -1 })
                .limit(30)
                .lean(),
        ]);
        const items = [];
        for (const ride of rides) {
            const target = rideTarget(ride, userId);
            if (target) items.push({ subject: { type: "ride", id: String(ride._id), title: target.title, link: target.link }, reviewedUser: String(target.reviewedUser), role: target.role, endedAt: target.endedAt });
        }
        for (const trip of trips) {
            const subject = { type: "trip", id: String(trip._id), title: tripTitle(trip), link: `/driver/trips/${trip._id}` };
            if (same(trip.driverUserId, userId)) {
                for (const passenger of trip.passengers || []) items.push({ subject, reviewedUser: String(passenger.userId), role: "client", endedAt: trip.departureAt });
            } else items.push({ subject, reviewedUser: String(trip.driverUserId), role: "provider", endedAt: trip.departureAt });
        }
        return items;
    },
};
