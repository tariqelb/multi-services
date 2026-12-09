// backend/apps/restaurant/services/userHooks.js
// What Snacks & Restaurants tells the main service about a user: admin
// counters, admin user page statistics, cleanup on account deletion, reviews.

import mongoose from "mongoose";

import RestaurantProfile from "../models/RestaurantProfile.js";
import RestaurantSaved from "../models/RestaurantSaved.js";
import RestaurantVisit from "../models/RestaurantVisit.js";
import { serviceReviewSummary } from "../../main/services/userReviews.js";
import { deleteReviewsOfUser } from "../../main/services/reviews/reviewCore.js";
import { portfolio } from "../controllers/portfolio/portfolioController.js";
import { removeRestaurantProfile } from "../controllers/restaurantController.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

export const userListDefaults = { restaurantProfile: 0, activeRestaurantProfile: 0 };

export const userActivity = {
    publisher: ["restaurantProfile"],
    activePublisher: ["activeRestaurantProfile"],
};

export async function getUserListStats(userIds) {
    const profiles = await RestaurantProfile.find({ ownerId: { $in: userIds.map(toObjectId) } }).select("ownerId status").lean();
    const byUser = new Map();
    for (const profile of profiles) byUser.set(String(profile.ownerId), { restaurantProfile: 1, activeRestaurantProfile: profile.status === "active" ? 1 : 0 });
    return byUser;
}

export async function getUserDetailStats(userId) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return {};
    const id = toObjectId(userId);
    const [profile, saved, visits] = await Promise.all([
        RestaurantProfile.findOne({ ownerId: id }).select("name status city views contactClicks dishCount").lean(),
        RestaurantSaved.countDocuments({ userId: id }),
        RestaurantVisit.countDocuments({ clientId: id, servedAt: { $ne: null } }),
    ]);
    return {
        restaurant: {
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            name: profile?.name || "",
            status: profile?.status || "",
            city: profile?.city || "",
            dishes: profile?.dishCount || 0,
            views: profile?.views || 0,
            contactClicks: profile?.contactClicks || 0,
            savedRestaurants: saved,
            visits,
        },
    };
}

export async function onUserDeleted(userId) {
    const id = toObjectId(userId);
    const profile = await RestaurantProfile.findOne({ ownerId: id }).lean();
    await deleteReviewsOfUser(id, "restaurant");
    await portfolio.deleteUserItems(id);
    await RestaurantSaved.deleteMany({ $or: [{ userId: id }, ...(profile ? [{ restaurantId: profile._id }] : [])] });
    await RestaurantVisit.deleteMany({ $or: [{ clientId: id }, { ownerId: id }] });
    if (profile) await removeRestaurantProfile(profile);
}

/** Reviews this user received in Snacks & Restaurants (My account > Reviews). */
export const getUserReviews = (userId, options) => serviceReviewSummary("restaurant", userId, options);
