// backend/apps/main/controllers/account/accountOverviewController.js
//
// "My account" (top bar of the main service): what the signed-in user has in
// every service, and the reviews they received everywhere. Main never
// imports a service: the numbers come from the hooks each service registers
// (see services/serviceRegistry.js).
//
//   GET /api/account/overview   -> { services: { property: {...}, vehicles: {...}, workers: {...} }, feedback: { total, open } }
//   GET /api/account/reviews    ?limit=1..50 (latest reviews per service, default 5)
//                               -> { summary: { averageRating, totalReviews }, services: { property: { averageRating, totalReviews, distribution, reviews } ... } }

import mongoose from "mongoose";

import Feedback from "../../models/Feedback.js";
import { getRegisteredServices, getUserDetailStats, getUserReviewSummaries } from "../../services/serviceRegistry.js";

const me = (req) => String(req.user?.userId || "");

/** Only the blocks of the services ({ property: {...} }), not the older top-level keys of the admin page. */
export function serviceBlocks(statistics = {}, services = getRegisteredServices()) {
    return Object.fromEntries(
        services.filter((name) => statistics[name] && typeof statistics[name] === "object").map((name) => [name, statistics[name]])
    );
}

/** Average of every service, weighted by its number of reviews. */
export function overallRating(byService = {}) {
    let total = 0;
    let sum = 0;
    for (const summary of Object.values(byService)) {
        const count = Number(summary?.totalReviews) || 0;
        total += count;
        sum += (Number(summary?.averageRating) || 0) * count;
    }
    return { averageRating: total ? Math.round((sum / total) * 10) / 10 : 0, totalReviews: total };
}

export const getAccountOverview = async (req, res) => {
    try {
        const userId = me(req);
        if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(401).json({ success: false, message: "Not authorized." });

        const [statistics, feedbackTotal, feedbackOpen] = await Promise.all([
            getUserDetailStats(userId),
            Feedback.countDocuments({ userId }),
            Feedback.countDocuments({ userId, status: { $in: ["open", "in_progress"] } }),
        ]);

        return res.status(200).json({
            success: true,
            services: serviceBlocks(statistics),
            feedback: { total: feedbackTotal, open: feedbackOpen },
        });
    } catch (error) {
        console.error("[Account] Overview error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your account." });
    }
};

export const getAccountReviews = async (req, res) => {
    try {
        const userId = me(req);
        if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(401).json({ success: false, message: "Not authorized." });

        const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 50);
        const services = await getUserReviewSummaries(userId, { limit });

        return res.status(200).json({ success: true, summary: overallRating(services), services });
    } catch (error) {
        console.error("[Account] Reviews error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your reviews." });
    }
};
