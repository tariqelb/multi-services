// backend/apps/workers/controllers/workerReviewController.js
//
// Ratings of daily workers, from the shared reviews (main/models/UserReview.js,
// /api/reviews/workers/...). Writing, the list and the Reviews page are shared;
// this file gives the worker pages and cards their rating.
//
//   DELETE /admin/reviews/:id  admin moderation (workerPublications section)

import mongoose from "mongoose";

import UserReview from "../../main/models/UserReview.js";
import { ratingSummary as sharedSummary, ratingsMap } from "../../main/services/reviews/reviewCore.js";

const isId = (value) => /^[a-f\d]{24}$/i.test(String(value || "")) && mongoose.Types.ObjectId.isValid(String(value));

export const EMPTY_RATING = { averageRating: 0, totalReviews: 0 };

/** { averageRating, totalReviews } of one worker. */
export async function ratingSummary(userId) {
    if (!isId(userId)) return { ...EMPTY_RATING };
    const summary = await sharedSummary("workers", userId);
    return { averageRating: summary.averageRating, totalReviews: summary.totalReviews };
}

/** Map userId -> rating, for a page of cards. */
export async function ratingsFor(userIds = []) {
    const map = await ratingsMap("workers", userIds);
    return new Map([...map.entries()].map(([id, rating]) => [id, { averageRating: rating.average, totalReviews: rating.count }]));
}

export async function deleteAdminWorkerReview(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid review ID." });
        const review = await UserReview.findOneAndDelete({ _id: req.params.id, service: "workers" }).lean();
        if (!review) return res.status(404).json({ success: false, message: "Review not found." });
        console.log(`[Workers] Admin ${req.user?.userId} deleted review ${review._id} of worker ${review.reviewedUser}`);
        return res.status(200).json({ success: true, id: String(review._id) });
    } catch (error) {
        console.error("[Workers] Admin review delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete this review." });
    }
}
