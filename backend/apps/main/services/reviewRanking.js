// backend/apps/main/services/reviewRanking.js
//
// "Reviews" pages of the services: people ranked by the reviews they
// received in one service, best first (same formula as the property and
// vehicle Reviews pages).
//
//   score = (average * reviews + siteAverage * PRIOR_REVIEWS) / (reviews + PRIOR_REVIEWS)
//   so one 5-star review does not beat forty 4.8-star ones. The average shown
//   is always the real one.
//
// reviewRankingHandler({ Model, reviewMatch, publisherIds, profileIdsOf, log })
//   Model          review model with { reviewedUser, rating, comment, createdAt }
//   reviewMatch    extra filter on the reviews (e.g. { role: "driver" })
//   publisherIds() user ids searchable by name (?q=), e.g. every driver
//   profileIdsOf(userIds) -> Map(userId -> public profile id) (link of each row)
// -> GET handler: ?q, page, limit
//    { users: [{ id, profileId, firstName, ..., averageRating, totalReviews, rank }], pagination, summary }

import User from "../models/User.js";

export const PRIOR_REVIEWS = 3;
const COMMENT_PREVIEW = 160;
const VISIBLE_USER = { accountStatus: "active", deletionRequestedAt: null };
const USER_FIELDS = { firstName: 1, lastName: 1, profileImage: 1, emailVerified: 1, phoneVerified: 1, createdAt: 1 };

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const intParam = (value, fallback, min, max) => {
    const number = Number.parseInt(value, 10);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

export function parseRankingQuery(query = {}) {
    const q = String(query.q ?? "").trim().replace(/\s+/g, " ").slice(0, 80);
    return { q, page: intParam(query.page, 1, 1, 10000), limit: intParam(query.limit, 20, 1, 50) };
}

/** Every word must be found in the first or the last name. */
export function nameFilter(q) {
    const words = String(q || "").split(" ").filter(Boolean).slice(0, 5);
    if (!words.length) return {};
    return {
        $and: words.map((word) => {
            const pattern = new RegExp(escapeRegex(word), "i");
            return { $or: [{ firstName: pattern }, { lastName: pattern }] };
        }),
    };
}

export function weightedScore(average, count, siteAverage) {
    if (!count) return 0;
    return (average * count + siteAverage * PRIOR_REVIEWS) / (count + PRIOR_REVIEWS);
}

const scoreStage = (siteAverage) => ({
    $addFields: {
        hasReviews: { $cond: [{ $gt: ["$totalReviews", 0] }, 1, 0] },
        score: {
            $cond: [
                { $gt: ["$totalReviews", 0] },
                { $divide: [{ $add: [{ $multiply: ["$average", "$totalReviews"] }, siteAverage * PRIOR_REVIEWS] }, { $add: ["$totalReviews", PRIOR_REVIEWS] }] },
                0,
            ],
        },
    },
});

const RANK_SORT = { hasReviews: -1, score: -1, totalReviews: -1, lastReviewAt: -1, _id: 1 };
const pageStages = ({ page, limit }) => [{ $facet: { total: [{ $count: "count" }], items: [{ $sort: RANK_SORT }, { $skip: (page - 1) * limit }, { $limit: limit }] } }];

const reviewStats = [
    { $sort: { createdAt: -1 } },
    {
        $group: {
            _id: "$reviewedUser",
            average: { $avg: "$rating" },
            totalReviews: { $sum: 1 },
            lastReviewAt: { $first: "$createdAt" },
            lastComment: { $first: "$comment" },
            five: { $sum: { $cond: [{ $gte: ["$rating", 5] }, 1, 0] } },
            low: { $sum: { $cond: [{ $lte: ["$rating", 2] }, 1, 0] } },
        },
    },
];

export function buildRankedPipeline(criteria, siteAverage, reviewMatch = {}) {
    return [
        ...(Object.keys(reviewMatch).length ? [{ $match: reviewMatch }] : []),
        ...reviewStats,
        {
            $lookup: {
                from: User.collection.name,
                let: { userId: "$_id" },
                pipeline: [{ $match: { $expr: { $eq: ["$_id", "$$userId"] }, ...VISIBLE_USER } }, { $project: USER_FIELDS }],
                as: "user",
            },
        },
        { $unwind: "$user" },
        scoreStage(siteAverage),
        ...pageStages(criteria),
    ];
}

export function buildSearchPipeline(criteria, siteAverage, publisherIds, reviewCollection, reviewMatch = {}) {
    return [
        { $match: { _id: { $in: publisherIds }, ...VISIBLE_USER, ...nameFilter(criteria.q) } },
        { $project: USER_FIELDS },
        {
            $lookup: {
                from: reviewCollection,
                let: { userId: "$_id" },
                pipeline: [{ $match: { $expr: { $eq: ["$reviewedUser", "$$userId"] }, ...reviewMatch } }, ...reviewStats],
                as: "stats",
            },
        },
        {
            $project: {
                _id: 1,
                user: Object.fromEntries(Object.keys(USER_FIELDS).map((field) => [field, `$${field}`])),
                average: { $ifNull: [{ $arrayElemAt: ["$stats.average", 0] }, 0] },
                totalReviews: { $ifNull: [{ $arrayElemAt: ["$stats.totalReviews", 0] }, 0] },
                lastReviewAt: { $ifNull: [{ $arrayElemAt: ["$stats.lastReviewAt", 0] }, null] },
                lastComment: { $ifNull: [{ $arrayElemAt: ["$stats.lastComment", 0] }, ""] },
                five: { $ifNull: [{ $arrayElemAt: ["$stats.five", 0] }, 0] },
                low: { $ifNull: [{ $arrayElemAt: ["$stats.low", 0] }, 0] },
            },
        },
        scoreStage(siteAverage),
        ...pageStages(criteria),
    ];
}

export function normalizeRankedUser(doc, rank, profileId = "") {
    const user = doc.user || {};
    const comment = String(doc.lastComment || "");
    return {
        id: String(doc._id),
        profileId: profileId ? String(profileId) : "",
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        profileImage: user.profileImage || "",
        emailVerified: Boolean(user.emailVerified),
        phoneVerified: Boolean(user.phoneVerified),
        memberSince: user.createdAt || null,
        averageRating: doc.totalReviews ? Number(Number(doc.average).toFixed(1)) : 0,
        totalReviews: doc.totalReviews || 0,
        fiveStarReviews: doc.five || 0,
        lowReviews: doc.low || 0,
        lastReviewAt: doc.lastReviewAt || null,
        lastComment: comment.length > COMMENT_PREVIEW ? `${comment.slice(0, COMMENT_PREVIEW).trimEnd()}…` : comment,
        rank,
    };
}

export function reviewRankingHandler({ Model, reviewMatch = {}, publisherIds, profileIdsOf = async () => new Map(), log = "[Reviews]" }) {
    return async (req, res) => {
        try {
            const criteria = parseRankingQuery(req.query);
            const [site] = await Model.aggregate([
                ...(Object.keys(reviewMatch).length ? [{ $match: reviewMatch }] : []),
                { $group: { _id: null, average: { $avg: "$rating" }, totalReviews: { $sum: 1 } } },
            ]);
            const siteAverage = site?.average || 0;
            const searching = Boolean(criteria.q);

            const [facet] = searching
                ? await User.aggregate(buildSearchPipeline(criteria, siteAverage, await publisherIds(), Model.collection.name, reviewMatch))
                : await Model.aggregate(buildRankedPipeline(criteria, siteAverage, reviewMatch));

            const items = facet?.items || [];
            const total = facet?.total?.[0]?.count || 0;
            const start = (criteria.page - 1) * criteria.limit;
            const profiles = await profileIdsOf(items.map((doc) => doc._id));

            return res.status(200).json({
                success: true,
                // Rank is a position in the full ranking; not shown for name searches.
                users: items.map((doc, index) => normalizeRankedUser(doc, searching ? null : start + index + 1, profiles.get(String(doc._id)))),
                pagination: { page: criteria.page, limit: criteria.limit, total, totalPages: Math.max(1, Math.ceil(total / criteria.limit)) },
                summary: { averageRating: Number(siteAverage.toFixed(1)), totalReviews: site?.totalReviews || 0 },
            });
        } catch (error) {
            console.error(`${log} Reviews ranking error:`, error);
            return res.status(500).json({ success: false, message: "Unable to load reviews." });
        }
    };
}
