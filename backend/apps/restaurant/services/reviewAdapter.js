// backend/apps/restaurant/services/reviewAdapter.js
//
// What the shared reviews need from Snacks & Restaurants
// (main/services/reviews/reviewAdapter.md):
//   providers   restaurants (reviews go to the owner of the page)
//   deals       a "visit": the client contacted the restaurant from its page
//               and the restaurant confirmed "Served". Only then the client
//               can rate it, once per visit.

import mongoose from "mongoose";

import RestaurantProfile from "../models/RestaurantProfile.js";
import RestaurantVisit from "../models/RestaurantVisit.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));
const same = (a, b) => Boolean(a && b && String(a) === String(b));

/** What reviewerId may rate for a visit (pure, tested), or null. Only the client rates. */
export function visitTarget(visit, restaurant, reviewerId) {
    if (!visit || !visit.servedAt || visit.rated || !same(visit.clientId, reviewerId)) return null;
    return { reviewedUser: visit.ownerId, role: "provider", title: restaurant?.name || "", link: `/restaurants/${visit.restaurantId}`, endedAt: visit.servedAt };
}

export const restaurantReviewAdapter = {
    path: "/restaurants/reviews",
    isProvider: async (userId) => Boolean(await RestaurantProfile.exists({ ownerId: userId })),
    profileLink: async (userId) => {
        const profile = await RestaurantProfile.findOne({ ownerId: userId }).select("_id").lean();
        return profile ? `/restaurants/${profile._id}` : "";
    },
    publisherIds: () => RestaurantProfile.distinct("ownerId"),
    profileIds: async (userIds) => new Map((await RestaurantProfile.find({ ownerId: { $in: userIds } }).select("ownerId").lean()).map((profile) => [String(profile.ownerId), profile._id])),
    // Profile reviews too only after a confirmed visit.
    interacted: async (clientId, providerId) => Boolean(await RestaurantVisit.exists({ clientId, ownerId: providerId, servedAt: { $ne: null } })),
    dealSubject: async ({ type, id, reviewerId }) => {
        if (type !== "visit" || !isId(id)) return null;
        const visit = await RestaurantVisit.findById(id).lean();
        const restaurant = visit && (await RestaurantProfile.findById(visit.restaurantId).select("name").lean());
        const target = visitTarget(visit, restaurant, reviewerId);
        return target && { ...target, after: () => RestaurantVisit.updateOne({ _id: visit._id }, { $set: { rated: true } }) };
    },
    pendingDeals: async (userId, { since }) => {
        const visits = await RestaurantVisit.find({ clientId: new mongoose.Types.ObjectId(String(userId)), servedAt: { $gte: since }, rated: false }).sort({ servedAt: -1 }).limit(50).lean();
        const names = new Map((await RestaurantProfile.find({ _id: { $in: visits.map((visit) => visit.restaurantId) } }).select("name").lean()).map((item) => [String(item._id), item]));
        return visits
            .map((visit) => {
                const target = visitTarget(visit, names.get(String(visit.restaurantId)), userId);
                return target && { subject: { type: "visit", id: String(visit._id), title: target.title, link: target.link }, reviewedUser: String(target.reviewedUser), role: target.role, endedAt: target.endedAt };
            })
            .filter(Boolean);
    },
};
