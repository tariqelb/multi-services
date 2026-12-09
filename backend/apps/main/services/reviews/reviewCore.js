// backend/apps/main/services/reviews/reviewCore.js
//
// The shared review system (main/models/UserReview.js): input rules, the
// views, the ratings used by every service and the writes. The services never
// write a review themselves; they call saveDealReview / saveProfileReview and
// read with ratingsMap / ratingSummary / scopedReviews.
//
//   ratingsMap("driver", userIds)        Map(userId -> { average, count })   (lists, cards)
//   ratingSummary("workers", userId)     { averageRating, totalReviews, distribution, kinds, criteria }
//   scopedReviews("vehicles")            { countDocuments, aggregate, find } of one service (statistics)

import mongoose from "mongoose";

import UserReview, { REVIEW_SERVICES } from "../../models/UserReview.js";

export { REVIEW_SERVICES };

/** Optional details a client can rate (1..5) when he rates a provider. */
export const REVIEW_CRITERIA = {
    property: ["communication", "accuracy", "value", "reliability"],
    vehicles: ["communication", "accuracy", "value", "reliability"],
    workers: ["quality", "punctuality", "value", "communication"],
    driver: ["punctuality", "driving", "cleanliness", "communication"],
    transporter: ["punctuality", "care", "value", "communication"],
    courier: ["punctuality", "care", "value", "communication"],
    restaurant: ["food", "service", "value", "cleanliness"],
};

export const REVIEW_LIMITS = {
    commentMin: 3,
    commentMax: 1000,
    replyMax: 500,
    reportMax: 300,
    // A deal can be rated during this many days after it ended.
    dealDays: 60,
    // Reports that hide a review until the team checks it.
    autoHideReports: 5,
};

export const VISIBLE = { status: "visible" };
export const isId = (value) => mongoose.isValidObjectId(String(value || ""));
export const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));
export const sameId = (a, b) => Boolean(a && b && String(a) === String(b));
export const isReviewService = (service) => REVIEW_SERVICES.includes(service);
const round1 = (value) => Math.round(Number(value || 0) * 10) / 10;

/* --------------------------------------------------
   Input
-------------------------------------------------- */

/**
 * { rating, comment, criteria } of a review (pure, tested).
 * A profile review needs a comment (3+ characters); a deal review does not.
 * Criteria are kept only when a client rates a provider.
 */
export function buildReviewInput(body = {}, { service, kind = "deal", role = "provider" } = {}) {
    const errors = {};
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = "Choose from 1 to 5 stars.";

    const comment = typeof body.comment === "string" ? body.comment.trim().replace(/\s+\n/g, "\n") : "";
    if (comment.length > REVIEW_LIMITS.commentMax) errors.comment = `${REVIEW_LIMITS.commentMax} characters at most.`;
    else if (kind === "profile" && comment.length < REVIEW_LIMITS.commentMin) errors.comment = "Write a few words about this person (3 characters at least).";

    const criteria = {};
    if (role === "provider" && body.criteria && typeof body.criteria === "object") {
        for (const key of REVIEW_CRITERIA[service] || []) {
            const value = Number(body.criteria[key]);
            if (Number.isInteger(value) && value >= 1 && value <= 5) criteria[key] = value;
        }
    }
    return { data: { rating, comment, criteria }, errors };
}

export const cleanReply = (text) => (typeof text === "string" ? text.trim().slice(0, REVIEW_LIMITS.replyMax) : "");

/* --------------------------------------------------
   Views
-------------------------------------------------- */

export function shortPerson(user) {
    if (!user || !user._id) return null;
    return {
        id: String(user._id),
        firstName: user.firstName || "",
        lastName: user.lastName ? `${String(user.lastName).charAt(0)}.` : "",
        profileImage: user.profileImage || "",
    };
}

const criteriaOf = (value) => {
    if (!value) return {};
    const entries = value instanceof Map ? [...value.entries()] : Object.entries(value);
    return Object.fromEntries(entries.filter(([, rating]) => Number.isFinite(Number(rating))));
};

/** Public view of a review. person: the other side (reviewer, or reviewed user for "given"). */
export function toReviewView(review, { viewerId = null, person = undefined } = {}) {
    const reviewer = person !== undefined ? person : review.reviewer && review.reviewer._id ? shortPerson(review.reviewer) : null;
    return {
        id: String(review._id),
        service: review.service,
        kind: review.kind,
        role: review.role,
        verified: review.kind === "deal",
        subject: review.kind === "deal" && review.subject?.type ? { type: review.subject.type, id: review.subject.id ? String(review.subject.id) : "", title: review.subject.title || "", link: review.subject.link || "" } : null,
        rating: review.rating,
        criteria: criteriaOf(review.criteria),
        comment: review.comment || "",
        reply: review.reply?.text ? { text: review.reply.text, at: review.reply.at } : null,
        createdAt: review.createdAt,
        editedAt: review.editedAt || null,
        reviewer,
        reviewedUserId: review.reviewedUser?._id ? String(review.reviewedUser._id) : String(review.reviewedUser || ""),
        mine: sameId(viewerId, review.reviewer?._id || review.reviewer),
        canReply: sameId(viewerId, review.reviewedUser?._id || review.reviewedUser),
    };
}

/* --------------------------------------------------
   Reads
-------------------------------------------------- */

/** Reviews of one service (visible only, provider side by default) with the model's read methods. */
export function scopedReviews(service, extra = { role: "provider" }, { Model = UserReview } = {}) {
    const scope = { service, ...VISIBLE, ...extra };
    return {
        collection: Model.collection,
        countDocuments: (filter = {}) => Model.countDocuments({ ...filter, ...scope }),
        aggregate: (pipeline = []) => Model.aggregate([{ $match: scope }, ...pipeline]),
        find: (filter = {}) => Model.find({ ...filter, ...scope }),
        exists: (filter = {}) => Model.exists({ ...filter, ...scope }),
    };
}

/** Map(userId -> { average, count }) of the reviews received in a service. */
export async function ratingsMap(service, userIds = [], role = "provider", { Model = UserReview } = {}) {
    const ids = [...new Set(userIds.filter(Boolean).map(String))].filter(isId).map(toObjectId);
    if (!ids.length) return new Map();
    const rows = await Model.aggregate([
        { $match: { service, role, ...VISIBLE, reviewedUser: { $in: ids } } },
        { $group: { _id: "$reviewedUser", average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), { average: round1(row.average), count: row.count }]));
}

/** Average, 5..1 bars, profile / deal counts and the average of each detail. */
export async function ratingSummary(service, userId, { role = "provider", Model = UserReview } = {}) {
    const empty = { averageRating: 0, totalReviews: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }, kinds: { profile: 0, deal: 0 }, criteria: {} };
    if (!isId(userId)) return empty;
    const match = { service, role, ...VISIBLE, reviewedUser: toObjectId(userId) };
    const [facet] = await Model.aggregate([
        { $match: match },
        {
            $facet: {
                stars: [{ $group: { _id: "$rating", count: { $sum: 1 } } }],
                kinds: [{ $group: { _id: "$kind", count: { $sum: 1 } } }],
                criteria: [
                    { $project: { pairs: { $objectToArray: { $ifNull: ["$criteria", {}] } } } },
                    { $unwind: "$pairs" },
                    { $group: { _id: "$pairs.k", average: { $avg: "$pairs.v" }, count: { $sum: 1 } } },
                ],
            },
        },
    ]);
    if (!facet) return empty;
    const summary = { ...empty, distribution: { ...empty.distribution }, kinds: { ...empty.kinds } };
    let sum = 0;
    for (const row of facet.stars || []) {
        const stars = Math.round(Number(row._id));
        if (stars >= 1 && stars <= 5) summary.distribution[stars] += row.count;
        summary.totalReviews += row.count;
        sum += Number(row._id) * row.count;
    }
    summary.averageRating = summary.totalReviews ? round1(sum / summary.totalReviews) : 0;
    for (const row of facet.kinds || []) if (row._id in summary.kinds) summary.kinds[row._id] = row.count;
    for (const row of facet.criteria || []) if ((REVIEW_CRITERIA[service] || []).includes(row._id)) summary.criteria[row._id] = { average: round1(row.average), count: row.count };
    return summary;
}

/** Set of "type:id:reviewedUser" a person already rated (to hide the "Rate" buttons). */
export async function ratedSubjects(service, reviewerId, { Model = UserReview } = {}) {
    if (!isId(reviewerId)) return new Set();
    const rows = await Model.find({ service, kind: "deal", reviewer: toObjectId(reviewerId) }).select("subject reviewedUser").lean();
    return new Set(rows.map((row) => `${row.subject?.type}:${row.subject?.id}:${row.reviewedUser}`));
}

/* --------------------------------------------------
   Writes
-------------------------------------------------- */

/** One rating of a deal (ride, trip, transport, deal). Throws code 11000 when already rated. */
export async function saveDealReview({ service, subject, reviewer, reviewedUser, role, data }, { Model = UserReview } = {}) {
    const criteria = role === "provider" && data.criteria && Object.keys(data.criteria).length ? data.criteria : undefined;
    return Model.create({
        service,
        kind: "deal",
        role,
        reviewer,
        reviewedUser,
        subject: { type: subject.type, id: subject.id, title: subject.title || "", link: subject.link || "" },
        rating: data.rating,
        comment: data.comment || "",
        ...(criteria ? { criteria } : {}),
    });
}

/** The client's overall review of a provider (created or changed). */
export async function saveProfileReview({ service, reviewer, reviewedUser, data, now = new Date() }, { Model = UserReview } = {}) {
    const filter = { service, kind: "profile", reviewer: toObjectId(reviewer), reviewedUser: toObjectId(reviewedUser) };
    const existing = await Model.findOne(filter).select("_id").lean();
    const set = { role: "provider", rating: data.rating, comment: data.comment, criteria: Object.keys(data.criteria || {}).length ? data.criteria : undefined };
    if (existing) set.editedAt = now;
    const review = await Model.findOneAndUpdate(filter, { $set: set, $setOnInsert: filter }, { upsert: true, returnDocument: "after", runValidators: true }).lean();
    return { review, created: !existing };
}

/** Account deleted: every review written or received (all services, or one). */
export async function deleteReviewsOfUser(userId, service = null, { Model = UserReview } = {}) {
    if (!isId(userId)) return;
    const id = toObjectId(userId);
    await Model.deleteMany({ ...(service ? { service } : {}), $or: [{ reviewer: id }, { reviewedUser: id }] });
}
