// backend/apps/restaurant/controllers/admin/restaurantAdminController.js
//
// Admin of Snacks & Restaurants.
//   GET    /api/restaurant/admin/statistics/:section?range=     overview
//   GET    /api/restaurant/admin/restaurants?status&q&page        pages (owner, city, menu, activity)
//   PATCH  /api/restaurant/admin/restaurants/:id                  { status: active | hidden | blocked }

import RestaurantProfile from "../../models/RestaurantProfile.js";
import User from "../../../main/models/User.js";
import { getRangeWindow } from "../../../main/utils/analytics.js";
import { escapeRegex } from "../../../main/utils/places.js";
import { normalize } from "../../../main/utils/businessPage.js";
import { ratingsFor, isId } from "../restaurantController.js";
import { RESTAURANT_STAT_SECTIONS, computeRestaurantSection } from "../../services/restaurantStatistics.js";

const LIMIT = 20;
const words = (value) => normalize(value || "").trim().split(/\s+/).filter((word) => word.length > 1).slice(0, 5);

export async function getRestaurantStatistics(req, res) {
    try {
        if (!RESTAURANT_STAT_SECTIONS.includes(req.params.section)) return res.status(404).json({ success: false, message: "Unknown statistics tab." });
        const window = getRangeWindow(req.query.range);
        const data = await computeRestaurantSection(req.params.section, window);
        return res.status(200).json({ success: true, range: window.range, section: req.params.section, ...data });
    } catch (error) {
        console.error(`[RestaurantAdmin] Statistics ${req.params.section} error:`, error);
        return res.status(500).json({ success: false, message: "Failed to load the statistics." });
    }
}

export async function listAdminRestaurants(req, res) {
    try {
        const filter = {};
        if (["active", "hidden", "blocked"].includes(req.query.status)) filter.status = req.query.status;
        const list = words(req.query.q);
        if (list.length) filter.$and = list.map((word) => ({ searchText: { $regex: escapeRegex(word) } }));
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const [profiles, total] = await Promise.all([
            RestaurantProfile.find(filter).select("-menu -searchText").sort({ createdAt: -1 }).skip((page - 1) * LIMIT).limit(LIMIT).lean(),
            RestaurantProfile.countDocuments(filter),
        ]);
        const [users, ratings] = await Promise.all([
            User.find({ _id: { $in: profiles.map((profile) => profile.ownerId) } }).select("firstName lastName email phoneNumber accountStatus").lean(),
            ratingsFor(profiles.map((profile) => profile.ownerId)),
        ]);
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        return res.status(200).json({
            success: true,
            restaurants: profiles.map((profile) => {
                const user = userOf.get(String(profile.ownerId));
                return {
                    id: String(profile._id),
                    ownerId: String(profile.ownerId),
                    name: profile.name,
                    kind: profile.kind,
                    cuisines: profile.cuisines || [],
                    city: profile.city,
                    logo: profile.logo?.path || "",
                    status: profile.status,
                    dishes: profile.dishCount || 0,
                    views: profile.views || 0,
                    contactClicks: profile.contactClicks || 0,
                    rating: ratings.get(String(profile.ownerId)) || { average: 0, count: 0 },
                    owner: user ? { name: [user.firstName, user.lastName].filter(Boolean).join(" "), email: user.email || "", phone: user.phoneNumber || "", accountStatus: user.accountStatus || "active" } : null,
                    createdAt: profile.createdAt,
                };
            }),
            pagination: { page, limit: LIMIT, total, totalPages: Math.max(1, Math.ceil(total / LIMIT)) },
        });
    } catch (error) {
        console.error("[RestaurantAdmin] List error:", error);
        return res.status(500).json({ success: false, message: "Failed to load the restaurants." });
    }
}

export async function setAdminRestaurantStatus(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(404).json({ success: false, message: "Restaurant not found." });
        const status = ["active", "hidden", "blocked"].includes(req.body?.status) ? req.body.status : null;
        if (!status) return res.status(400).json({ success: false, message: "Invalid status." });
        const profile = await RestaurantProfile.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after" }).select("status").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Restaurant not found." });
        return res.status(200).json({ success: true, status: profile.status });
    } catch (error) {
        console.error("[RestaurantAdmin] Status error:", error);
        return res.status(500).json({ success: false, message: "Failed to update the restaurant." });
    }
}
