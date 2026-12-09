// backend/apps/restaurant/services/restaurantStatistics.js
//
// Statistics of Snacks & Restaurants (one tab, "overview"): pages published,
// on the map, dishes, how much clients look at them and contact them,
// confirmed visits and reviews, cuisines, cities, kinds, the most viewed,
// the most contacted and the best rated.

import RestaurantProfile from "../models/RestaurantProfile.js";
import RestaurantSaved from "../models/RestaurantSaved.js";
import RestaurantVisit from "../models/RestaurantVisit.js";
import { scopedReviews } from "../../main/services/reviews/reviewCore.js";
import { bucketExpression, currentMatch } from "../../main/utils/analytics.js";
import { countPair, mergeTrends } from "../../main/utils/statsKit.js";

export const RESTAURANT_STAT_SECTIONS = ["overview"];

const named = (rows = []) => rows.filter((row) => row._id !== null && row._id !== undefined && row._id !== "").map((row) => ({ name: String(row._id), value: row.value }));
const cityKey = (field) => ({ $toLower: { $trim: { input: { $ifNull: [field, ""] } } } });
const trendOf = (Model, match, key, unit, field = "createdAt") =>
    Model.aggregate([{ $match: match }, { $group: { _id: bucketExpression(`$${field}`, unit), [key]: { $sum: 1 } } }, { $project: { _id: 0, date: "$_id", [key]: 1 } }]);
const top = (field) => RestaurantProfile.find({ status: "active", [field]: { $gt: 0 } }).sort({ [field]: -1 }).limit(10).select(`name ${field}`).lean();

export async function restaurantOverview(window) {
    const active = { status: "active" };
    const [newRestaurants, saves, contacts, served, reviews, stock, totals, cuisines, kinds, cities, trend, mostViewed, mostContacted] = await Promise.all([
        countPair(RestaurantProfile, window, "createdAt"),
        countPair(RestaurantSaved, window, "createdAt"),
        countPair(RestaurantVisit, window, "createdAt"),
        countPair(RestaurantVisit, window, "servedAt", { servedAt: { $ne: null } }),
        countPair(scopedReviews("restaurant", {}), window, "createdAt"),
        Promise.all([
            RestaurantProfile.countDocuments(active),
            RestaurantProfile.countDocuments({ status: "hidden" }),
            RestaurantProfile.countDocuments({ status: "blocked" }),
            RestaurantProfile.countDocuments({ ...active, lat: { $ne: null } }),
            RestaurantProfile.countDocuments({ ...active, "services.delivery": true }),
        ]),
        RestaurantProfile.aggregate([{ $match: active }, { $group: { _id: null, views: { $sum: "$views" }, contactClicks: { $sum: "$contactClicks" }, dishes: { $sum: "$dishCount" } } }]),
        RestaurantProfile.aggregate([{ $match: active }, { $unwind: "$cuisines" }, { $group: { _id: "$cuisines", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        RestaurantProfile.aggregate([{ $match: active }, { $group: { _id: "$kind", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        RestaurantProfile.aggregate([{ $match: active }, { $group: { _id: cityKey("$city"), city: { $first: "$city" }, value: { $sum: 1 } } }, { $sort: { value: -1 } }, { $limit: 12 }]),
        Promise.all([
            trendOf(RestaurantProfile, currentMatch(window, "createdAt"), "restaurants", window.unit),
            trendOf(RestaurantVisit, currentMatch(window, "createdAt"), "contacts", window.unit),
            trendOf(RestaurantVisit, currentMatch(window, "servedAt", { servedAt: { $ne: null } }), "served", window.unit, "servedAt"),
        ]),
        top("views"),
        top("contactClicks"),
    ]);
    return {
        kpis: { newRestaurants, saves, contacts, served, reviews },
        stock: {
            restaurants: stock[0],
            hidden: stock[1],
            blocked: stock[2],
            onMap: stock[3],
            delivery: stock[4],
            views: totals[0]?.views || 0,
            contactClicks: totals[0]?.contactClicks || 0,
            dishes: totals[0]?.dishes || 0,
        },
        trend: mergeTrends(trend, window, { restaurants: 0, contacts: 0, served: 0 }),
        cuisines: named(cuisines),
        kinds: named(kinds),
        cities: cities.filter((row) => row._id).map((row) => ({ name: row.city, value: row.value })),
        mostViewed: mostViewed.map((row) => ({ id: String(row._id), name: row.name, value: row.views })),
        mostContacted: mostContacted.map((row) => ({ id: String(row._id), name: row.name, value: row.contactClicks })),
    };
}

export async function computeRestaurantSection(section, window) {
    return restaurantOverview(window);
}
