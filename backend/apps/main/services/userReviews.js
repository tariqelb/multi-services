// backend/apps/main/services/userReviews.js
//
// Reviews a user received in one service, for "My account > Reviews".
// Every service registers getUserReviews (see serviceRegistry.js) with:
//
//   getUserReviews: (userId, options) => serviceReviewSummary("vehicles", userId, options)
//
// reviewSummary(Model, ...) works on any model with { reviewedUser, rating, comment }.
//
// -> { averageRating, totalReviews, distribution: { 5: n, ... }, reviews: [latest] }
// The reviewer is shown as "First L." (like the public profiles).

import mongoose from "mongoose";

import { scopedReviews } from "./reviews/reviewCore.js";

const REVIEWER_FIELDS = "firstName lastName profileImage";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

function reviewerView(reviewer) {
    if (!reviewer) return null;
    return {
        id: String(reviewer._id),
        firstName: reviewer.firstName || "",
        lastName: reviewer.lastName ? `${String(reviewer.lastName).charAt(0)}.` : "",
        profileImage: reviewer.profileImage || "",
    };
}

export async function reviewSummary(Model, userId, { limit = 5 } = {}) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) {
        return { averageRating: 0, totalReviews: 0, distribution: {}, reviews: [] };
    }
    const id = toObjectId(userId);
    const [groups, latest] = await Promise.all([
        Model.aggregate([{ $match: { reviewedUser: id } }, { $group: { _id: "$rating", count: { $sum: 1 } } }]),
        Model.find({ reviewedUser: id })
            .populate("reviewer", REVIEWER_FIELDS)
            .sort({ createdAt: -1 })
            .limit(Math.min(Math.max(Number(limit) || 5, 1), 50))
            .lean(),
    ]);

    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let total = 0;
    let sum = 0;
    for (const group of groups) {
        const rating = Math.round(Number(group._id));
        if (rating >= 1 && rating <= 5) distribution[rating] += group.count;
        total += group.count;
        sum += Number(group._id) * group.count;
    }

    return {
        averageRating: total ? Math.round((sum / total) * 10) / 10 : 0,
        totalReviews: total,
        distribution,
        reviews: latest.map((review) => ({
            id: String(review._id),
            rating: review.rating,
            comment: review.comment || "",
            createdAt: review.createdAt,
            reviewer: reviewerView(review.reviewer),
        })),
    };
}

/**
 * Same summary from the shared reviews (main/models/UserReview.js): the
 * reviews a user received as a provider in one service.
 *   getUserReviews: (userId, options) => serviceReviewSummary("vehicles", userId, options)
 */
export async function serviceReviewSummary(service, userId, options = {}) {
    return reviewSummary(scopedReviews(service, { role: options.role || "provider" }), userId, options);
}
