// backend/apps/workers/controllers/workerReviewController.js
//
// Reviews of daily workers: 1 to 5 stars and a comment. Any signed-in person
// (not the worker himself) can review a worker who has a profile; one review
// per person, which he can change or delete. The worker is notified of a new
// review. Ratings show on the profile page, the cards and "My publications".
//
//   GET    /reviews/:userId    reviews of a worker (+ my review when signed in)
//   PUT    /reviews/:userId    { rating, comment } add or change my review
//   DELETE /reviews/:userId    delete my review
//   DELETE /admin/reviews/:id  admin moderation

import mongoose from "mongoose";

import WorkerReview from "../models/WorkerReview.js";
import WorkerProfile from "../models/WorkerProfile.js";
import User from "../../main/models/User.js";
import { notifyWorkerReview } from "../services/materialNotifier.js";

const isId = (value) => /^[a-f\d]{24}$/i.test(String(value || "")) && mongoose.Types.ObjectId.isValid(String(value));
const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));
const VISIBLE_USER = { accountStatus: "active", deletionRequestedAt: null }; // same rule as vehicle reviews
const REVIEWER_FIELDS = "firstName lastName profileImage";

export const EMPTY_RATING = { averageRating: 0, totalReviews: 0 };

/** { averageRating, totalReviews } of one worker. */
export async function ratingSummary(userId, { ReviewModel = WorkerReview } = {}) {
    if (!isId(userId)) return { ...EMPTY_RATING };
    const [summary] = await ReviewModel.aggregate([
        { $match: { reviewedUser: toObjectId(userId) } },
        { $group: { _id: null, average: { $avg: "$rating" }, total: { $sum: 1 } } },
    ]);
    return { averageRating: summary ? Number(summary.average.toFixed(1)) : 0, totalReviews: summary?.total || 0 };
}

/** Map userId -> rating, for a page of cards. */
export async function ratingsFor(userIds = [], { ReviewModel = WorkerReview } = {}) {
    const ids = [...new Set(userIds.map(String))].filter(isId).map(toObjectId);
    if (!ids.length) return new Map();
    const rows = await ReviewModel.aggregate([
        { $match: { reviewedUser: { $in: ids } } },
        { $group: { _id: "$reviewedUser", average: { $avg: "$rating" }, total: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), { averageRating: Number(row.average.toFixed(1)), totalReviews: row.total }]));
}

export function parseReviewInput(body = {}) {
    const rating = Number(body.rating);
    const comment = typeof body.comment === "string" ? body.comment.replace(/<[^>]*>/g, "").trim() : "";
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Choose from 1 to 5 stars.", field: "rating" };
    if (comment.length < 3 || comment.length > 1000) return { error: "Write between 3 and 1000 characters.", field: "comment" };
    return { data: { rating, comment } };
}

export const toReviewView = (review) => ({
    id: String(review._id),
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
    reviewer: review.reviewer
        ? {
              id: String(review.reviewer._id),
              firstName: review.reviewer.firstName || "",
              // Initial only: reviews are public.
              lastName: review.reviewer.lastName ? `${String(review.reviewer.lastName).charAt(0)}.` : "",
              profileImage: review.reviewer.profileImage || "",
          }
        : null,
});

export async function listWorkerReviews(req, res) {
    try {
        const { userId } = req.params;
        if (!isId(userId)) return res.status(400).json({ success: false, message: "Invalid user ID." });
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
        const viewerId = req.user?.userId;

        const [reviews, rating, mine] = await Promise.all([
            WorkerReview.find({ reviewedUser: userId }).populate("reviewer", REVIEWER_FIELDS).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            ratingSummary(userId),
            viewerId && isId(viewerId) ? WorkerReview.findOne({ reviewedUser: userId, reviewer: viewerId }).populate("reviewer", REVIEWER_FIELDS).lean() : null,
        ]);
        // Distribution 5..1 stars (for the summary bars).
        const rows = await WorkerReview.aggregate([{ $match: { reviewedUser: toObjectId(userId) } }, { $group: { _id: "$rating", count: { $sum: 1 } } }]);
        const distribution = Object.fromEntries([5, 4, 3, 2, 1].map((stars) => [stars, rows.find((row) => row._id === stars)?.count || 0]));

        return res.status(200).json({
            success: true,
            reviews: reviews.map(toReviewView),
            rating: { ...rating, distribution },
            myReview: mine ? toReviewView(mine) : null,
            canReview: Boolean(viewerId) && String(viewerId) !== String(userId),
            pagination: { page, totalPages: Math.max(1, Math.ceil(rating.totalReviews / limit)), hasMore: (page - 1) * limit + reviews.length < rating.totalReviews },
        });
    } catch (error) {
        console.error("[Workers] Reviews error:", error);
        return res.status(500).json({ success: false, message: "Unable to load reviews." });
    }
}

export async function saveWorkerReview(req, res) {
    try {
        const { userId } = req.params;
        const reviewerId = req.user?.userId;
        if (!isId(userId)) return res.status(400).json({ success: false, message: "Invalid user ID." });
        if (String(reviewerId) === String(userId)) return res.status(403).json({ success: false, message: "You cannot review yourself." });

        const { data, error, field } = parseReviewInput(req.body);
        if (error) return res.status(400).json({ success: false, message: error, errors: { [field]: error } });

        const [profile, reviewer] = await Promise.all([
            WorkerProfile.findOne({ userId }).select("_id status").lean(),
            User.findOne({ _id: reviewerId, ...VISIBLE_USER }).select("_id").lean(),
        ]);
        if (!profile) return res.status(404).json({ success: false, message: "This person has no worker profile." });
        if (!reviewer) return res.status(403).json({ success: false, message: "Your account cannot submit a review." });

        const existing = await WorkerReview.findOne({ reviewer: reviewerId, reviewedUser: userId }).select("_id").lean();
        const review = await WorkerReview.findOneAndUpdate(
            { reviewer: reviewerId, reviewedUser: userId },
            { $set: data, $setOnInsert: { reviewer: reviewerId, reviewedUser: userId } },
            { upsert: true, returnDocument: "after", runValidators: true }
        )
            .populate("reviewer", REVIEWER_FIELDS)
            .lean();

        if (!existing) {
            notifyWorkerReview({ workerUserId: userId, reviewerId, rating: data.rating, profileId: String(profile._id), io: req.app?.get?.("io") }).catch((notifyError) =>
                console.error("[Workers] Review notification:", notifyError)
            );
        }
        return res.status(existing ? 200 : 201).json({
            success: true,
            message: existing ? "Your review is updated." : "Thank you for your review.",
            review: toReviewView(review),
            rating: await ratingSummary(userId),
        });
    } catch (error) {
        console.error("[Workers] Save review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your review." });
    }
}

export async function deleteMyWorkerReview(req, res) {
    try {
        const { userId } = req.params;
        if (!isId(userId)) return res.status(400).json({ success: false, message: "Invalid user ID." });
        const result = await WorkerReview.deleteOne({ reviewer: req.user.userId, reviewedUser: userId });
        if (!result.deletedCount) return res.status(404).json({ success: false, message: "You have no review here." });
        return res.status(200).json({ success: true, rating: await ratingSummary(userId) });
    } catch (error) {
        console.error("[Workers] Delete review error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your review." });
    }
}

export async function deleteAdminWorkerReview(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid review ID." });
        const review = await WorkerReview.findByIdAndDelete(req.params.id).lean();
        if (!review) return res.status(404).json({ success: false, message: "Review not found." });
        console.log(`[Workers] Admin ${req.user?.userId} deleted review ${review._id} of worker ${review.reviewedUser}`);
        return res.status(200).json({ success: true, id: String(review._id) });
    } catch (error) {
        console.error("[Workers] Admin review delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete this review." });
    }
}
