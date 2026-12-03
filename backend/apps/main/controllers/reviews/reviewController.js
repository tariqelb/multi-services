// backend/apps/main/controllers/reviews/reviewController.js
//
// The shared reviews of every service (main/models/UserReview.js).
//   GET    /api/reviews/:service/users/:userId            summary + reviews (?role, kind, page, limit) + what I can do
//   PUT    /api/reviews/:service/users/:userId/profile    my overall review of a provider (create / change)
//   DELETE /api/reviews/:service/users/:userId/profile
//   POST   /api/reviews/:service/deals/:type/:id          rate a deal (ride, trip, transport, deal)
//   GET    /api/reviews/:service/ranking                  providers ranked by their reviews (?q, page)
//   GET    /api/reviews/:service/mine                     received (as provider, as client) and given
//   GET    /api/reviews/:service/to-review                deals I can rate, deals to confirm, my declarations
//   PUT    /api/reviews/:id/reply  (DELETE)               the reviewed person answers once
//   POST   /api/reviews/:id/report                        report a review
//   admin: GET /api/reviews/admin/list, PATCH|DELETE /api/reviews/admin/:id
// What each service knows (providers, contacts, its own deals) comes from its
// adapter (main/services/reviews/reviewAdapter.md).

import UserReview from "../../models/UserReview.js";
import ServiceDeal from "../../models/ServiceDeal.js";
import User from "../../models/User.js";
import { getReviewAdapter } from "../../services/serviceRegistry.js";
import { reviewRankingHandler } from "../../services/reviewRanking.js";
import {
    REVIEW_CRITERIA,
    REVIEW_LIMITS,
    VISIBLE,
    buildReviewInput,
    cleanReply,
    isId,
    isReviewService,
    ratedSubjects,
    ratingSummary,
    saveDealReview,
    saveProfileReview,
    sameId,
    shortPerson,
    toObjectId,
    toReviewView,
} from "../../services/reviews/reviewCore.js";
import { notifyNewReview, notifyReply } from "../../services/reviews/reviewNotifier.js";

const VISIBLE_USER = { accountStatus: "active", deletionRequestedAt: null };
const PERSON_FIELDS = "firstName lastName profileImage";
const DAY = 86400000;
const intParam = (value, fallback, min, max) => Math.min(max, Math.max(min, Number.parseInt(value, 10) || fallback));
const ioOf = (req) => req.app?.get?.("io") || null;
const notFound = (res, message = "Not found.") => res.status(404).json({ success: false, message });

const serviceOf = (req, res) => {
    const service = req.params.service;
    if (!isReviewService(service)) {
        res.status(404).json({ success: false, message: "Unknown service." });
        return null;
    }
    return { service, adapter: getReviewAdapter(service) || {} };
};

const call = async (fn, fallback, ...args) => {
    if (typeof fn !== "function") return fallback;
    try {
        return await fn(...args);
    } catch (error) {
        console.error("[Reviews] Adapter error:", error?.message || error);
        return fallback;
    }
};

const nameOf = async (userId) => {
    const user = await User.findById(userId).select("firstName lastName").lean();
    return user ? [user.firstName, user.lastName ? `${String(user.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "";
};

/* --------------------------------------------------
   Eligibility
-------------------------------------------------- */

/** A confirmed deal between the two people (ServiceDeal). */
export const hasConfirmedDeal = (service, clientId, providerId, { Deal = ServiceDeal } = {}) =>
    Deal.exists({ service, status: "confirmed", clientId: toObjectId(clientId), providerId: toObjectId(providerId) }).then(Boolean);

/** Can clientId write (or change) a profile review of providerId? -> { ok, reason } */
export async function profileReviewRight({ service, adapter, clientId, providerId, existing = false }, deps = {}) {
    if (sameId(clientId, providerId)) return { ok: false, reason: "self" };
    if (existing) return { ok: true, reason: null };
    if (!(await call(adapter.isProvider, true, providerId))) return { ok: false, reason: "notProvider" };
    const contact = (await call(adapter.interacted, false, clientId, providerId)) || (await hasConfirmedDeal(service, clientId, providerId, deps));
    return contact ? { ok: true, reason: null } : { ok: false, reason: "noContact" };
}

/** Deals this user can still rate in a service (own deals of the service + confirmed ServiceDeals). */
export async function pendingDealsFor({ service, adapter, userId, now = new Date() }, { Deal = ServiceDeal, Model = UserReview } = {}) {
    const since = new Date(now.getTime() - REVIEW_LIMITS.dealDays * DAY);
    const me = toObjectId(userId);
    const [own, deals, rated] = await Promise.all([
        call(adapter.pendingDeals, [], userId, { since }),
        Deal.find({ service, status: "confirmed", confirmedAt: { $gte: since }, $or: [{ clientId: me }, { providerId: me }] }).sort({ confirmedAt: -1 }).limit(100).lean(),
        ratedSubjects(service, userId, { Model }),
    ]);
    const fromDeals = deals.map((deal) => {
        const asClient = sameId(deal.clientId, userId);
        return {
            subject: { type: "deal", id: String(deal._id), title: deal.title, link: deal.link },
            reviewedUser: String(asClient ? deal.providerId : deal.clientId),
            role: asClient ? "provider" : "client",
            endedAt: deal.confirmedAt,
            dealKind: deal.kind,
        };
    });
    return [...(own || []), ...fromDeals].filter((item) => !rated.has(`${item.subject.type}:${item.subject.id}:${item.reviewedUser}`));
}

async function withPeople(items) {
    const users = await User.find({ _id: { $in: items.map((item) => item.reviewedUser).filter(isId) } }).select(PERSON_FIELDS).lean();
    const byId = new Map(users.map((user) => [String(user._id), shortPerson(user)]));
    return items.map((item) => ({ ...item, reviewedUser: String(item.reviewedUser), person: byId.get(String(item.reviewedUser)) || null }));
}

/* --------------------------------------------------
   Reviews of a person
-------------------------------------------------- */

export async function listUserReviews(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    const { service, adapter } = scope;
    try {
        const { userId } = req.params;
        if (!isId(userId)) return notFound(res, "Profile not found.");
        if (!(await User.exists({ _id: userId, ...VISIBLE_USER }))) return notFound(res, "Profile not found.");
        const role = req.query.role === "client" ? "client" : "provider";
        const kind = ["profile", "deal"].includes(req.query.kind) ? req.query.kind : null;
        const page = intParam(req.query.page, 1, 1, 1000);
        const limit = intParam(req.query.limit, 10, 1, 50);
        const filter = { service, role, ...VISIBLE, reviewedUser: toObjectId(userId), ...(kind ? { kind } : {}) };
        const viewerId = req.user?.userId || null;

        const [summary, reviews, total, myReview] = await Promise.all([
            ratingSummary(service, userId, { role }),
            UserReview.find(filter).populate("reviewer", PERSON_FIELDS).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            UserReview.countDocuments(filter),
            viewerId && role === "provider" ? UserReview.findOne({ service, kind: "profile", reviewer: viewerId, reviewedUser: userId }).populate("reviewer", PERSON_FIELDS).lean() : null,
        ]);

        let viewer = null;
        if (viewerId) {
            const self = sameId(viewerId, userId);
            const right = self ? { ok: false, reason: "self" } : await profileReviewRight({ service, adapter, clientId: viewerId, providerId: userId, existing: Boolean(myReview) });
            const pending = self ? [] : (await pendingDealsFor({ service, adapter, userId: viewerId })).filter((item) => sameId(item.reviewedUser, userId));
            viewer = {
                self,
                canReviewProfile: right.ok && role === "provider",
                reason: right.reason,
                myProfileReview: myReview ? toReviewView(myReview, { viewerId }) : null,
                pendingDeals: await withPeople(pending),
            };
        }

        return res.status(200).json({
            success: true,
            service,
            role,
            criteria: REVIEW_CRITERIA[service],
            summary,
            reviews: reviews.map((review) => toReviewView(review, { viewerId })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)), hasMore: page * limit < total },
            viewer,
        });
    } catch (error) {
        console.error("[Reviews] List error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the reviews." });
    }
}

/* --------------------------------------------------
   Profile review (once per client and provider)
-------------------------------------------------- */

export async function saveMyProfileReview(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    const { service, adapter } = scope;
    try {
        const { userId } = req.params;
        const clientId = req.user.userId;
        if (!isId(userId) || !(await User.exists({ _id: userId, ...VISIBLE_USER }))) return notFound(res, "Profile not found.");
        const { data, errors } = buildReviewInput(req.body || {}, { service, kind: "profile", role: "provider" });
        if (Object.keys(errors).length) return res.status(400).json({ success: false, message: Object.values(errors)[0], errors });

        const existing = await UserReview.exists({ service, kind: "profile", reviewer: clientId, reviewedUser: userId });
        const right = await profileReviewRight({ service, adapter, clientId, providerId: userId, existing: Boolean(existing) });
        if (!right.ok) {
            const message =
                right.reason === "self"
                    ? "You cannot review yourself."
                    : right.reason === "notProvider"
                      ? "This person has no profile to review in this service."
                      : "You can review a profile after you contacted this person or made a deal together.";
            return res.status(403).json({ success: false, message, reason: right.reason });
        }

        const { review, created } = await saveProfileReview({ service, reviewer: clientId, reviewedUser: userId, data });
        if (created) notifyNewReview({ io: ioOf(req), review, reviewerName: await nameOf(clientId), path: adapter.path });
        const full = await UserReview.findById(review._id).populate("reviewer", PERSON_FIELDS).lean();
        return res.status(created ? 201 : 200).json({ success: true, review: toReviewView(full, { viewerId: clientId }), summary: await ratingSummary(service, userId) });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already reviewed this profile." });
        console.error("[Reviews] Profile review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your review." });
    }
}

export async function deleteMyProfileReview(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    try {
        const { userId } = req.params;
        if (!isId(userId)) return notFound(res);
        const result = await UserReview.deleteOne({ service: scope.service, kind: "profile", reviewer: req.user.userId, reviewedUser: userId });
        if (!result.deletedCount) return notFound(res, "Review not found.");
        return res.status(200).json({ success: true, summary: await ratingSummary(scope.service, userId) });
    } catch (error) {
        console.error("[Reviews] Delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your review." });
    }
}

/* --------------------------------------------------
   Deal review (once per deal and side)
-------------------------------------------------- */

/** What reviewerId may rate for a ServiceDeal (pure, tested). */
export function serviceDealTarget(deal, reviewerId, now = new Date()) {
    if (!deal || deal.status !== "confirmed") return null;
    const asClient = sameId(deal.clientId, reviewerId);
    if (!asClient && !sameId(deal.providerId, reviewerId)) return null;
    if (deal.confirmedAt && now.getTime() - new Date(deal.confirmedAt).getTime() > REVIEW_LIMITS.dealDays * DAY) return null;
    return { reviewedUser: asClient ? deal.providerId : deal.clientId, role: asClient ? "provider" : "client", title: deal.title, link: deal.link, endedAt: deal.confirmedAt };
}

export async function reviewDeal(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    const { service, adapter } = scope;
    try {
        const { type, id } = req.params;
        const reviewerId = req.user.userId;
        if (!isId(id) || !/^[a-z]{2,20}$/.test(type)) return notFound(res);
        const target =
            type === "deal"
                ? serviceDealTarget(await ServiceDeal.findOne({ _id: id, service }).lean(), reviewerId)
                : await call(adapter.dealSubject, null, { type, id, reviewerId, body: req.body || {} });
        if (!target) return res.status(400).json({ success: false, message: "You can rate after the deal is done (and confirmed)." });

        const { data, errors } = buildReviewInput(req.body || {}, { service, kind: "deal", role: target.role });
        if (Object.keys(errors).length) return res.status(400).json({ success: false, message: Object.values(errors)[0], errors });

        const review = await saveDealReview({ service, subject: { type, id, title: target.title, link: target.link }, reviewer: reviewerId, reviewedUser: target.reviewedUser, role: target.role, data });
        if (typeof target.after === "function") await call(target.after, null);
        notifyNewReview({ io: ioOf(req), review, reviewerName: await nameOf(reviewerId), path: adapter.path });
        return res.status(201).json({ success: true, review: toReviewView(review.toObject ? review.toObject() : review, { viewerId: reviewerId, person: null }) });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already rated this." });
        console.error("[Reviews] Deal review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your rating." });
    }
}

/* --------------------------------------------------
   Reviews page: ranking, mine, to review
-------------------------------------------------- */

export function rankingFor(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    const { service, adapter } = scope;
    return reviewRankingHandler({
        Model: UserReview,
        reviewMatch: { service, role: "provider", ...VISIBLE },
        publisherIds: async () => (await call(adapter.publisherIds, [])) || [],
        profileIdsOf: async (userIds) => (await call(adapter.profileIds, new Map(), userIds)) || new Map(),
        log: `[Reviews:${service}]`,
    })(req, res);
}

export async function listMyReviews(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    const { service } = scope;
    try {
        const me = toObjectId(req.user.userId);
        const [received, given, asProvider, asClient] = await Promise.all([
            UserReview.find({ service, ...VISIBLE, reviewedUser: me }).populate("reviewer", PERSON_FIELDS).sort({ createdAt: -1 }).limit(100).lean(),
            UserReview.find({ service, reviewer: me }).populate("reviewedUser", PERSON_FIELDS).sort({ createdAt: -1 }).limit(100).lean(),
            ratingSummary(service, me, { role: "provider" }),
            ratingSummary(service, me, { role: "client" }),
        ]);
        const view = (review) => toReviewView(review, { viewerId: me });
        return res.status(200).json({
            success: true,
            service,
            asProvider: { summary: asProvider, reviews: received.filter((review) => review.role === "provider").map(view) },
            asClient: { summary: asClient, reviews: received.filter((review) => review.role === "client").map(view) },
            given: given.map((review) => toReviewView(review, { viewerId: me, person: shortPerson(review.reviewedUser) })),
        });
    } catch (error) {
        console.error("[Reviews] Mine error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your reviews." });
    }
}

export async function listToReview(req, res) {
    const scope = serviceOf(req, res);
    if (!scope) return undefined;
    const { service, adapter } = scope;
    try {
        const me = toObjectId(req.user.userId);
        const [deals, toConfirm, declared] = await Promise.all([
            pendingDealsFor({ service, adapter, userId: me }),
            ServiceDeal.find({ service, providerId: me, status: "pending" }).populate("clientId", PERSON_FIELDS).sort({ createdAt: -1 }).limit(50).lean(),
            ServiceDeal.find({ service, clientId: me, status: { $in: ["pending", "declined"] } }).populate("providerId", PERSON_FIELDS).sort({ createdAt: -1 }).limit(50).lean(),
        ]);
        const dealView = (deal, person) => ({ id: String(deal._id), itemType: deal.itemType, kind: deal.kind, title: deal.title, link: deal.link, note: deal.note, status: deal.status, createdAt: deal.createdAt, person: shortPerson(person) });
        return res.status(200).json({
            success: true,
            service,
            criteria: REVIEW_CRITERIA[service],
            deals: (await withPeople(deals)).sort((a, b) => new Date(b.endedAt || 0) - new Date(a.endedAt || 0)),
            toConfirm: toConfirm.map((deal) => dealView(deal, deal.clientId)),
            declared: declared.map((deal) => dealView(deal, deal.providerId)),
        });
    } catch (error) {
        console.error("[Reviews] To review error:", error);
        return res.status(500).json({ success: false, message: "Unable to load what you can rate." });
    }
}

/* --------------------------------------------------
   Reply, report
-------------------------------------------------- */

export async function replyToReview(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const review = await UserReview.findById(req.params.id).lean();
        if (!review || review.status !== "visible" || !sameId(review.reviewedUser, req.user.userId)) return notFound(res, "Review not found.");
        const removing = req.method === "DELETE";
        const text = removing ? "" : cleanReply(req.body?.text);
        if (!removing && text.length < 2) return res.status(400).json({ success: false, message: "Write your answer." });
        const updated = await UserReview.findOneAndUpdate({ _id: review._id }, { $set: { reply: { text, at: removing ? null : new Date() } } }, { returnDocument: "after" })
            .populate("reviewer", PERSON_FIELDS)
            .lean();
        if (!removing && !review.reply?.text) notifyReply({ io: ioOf(req), review: updated, name: await nameOf(req.user.userId), path: getReviewAdapter(review.service)?.path });
        return res.status(200).json({ success: true, review: toReviewView(updated, { viewerId: req.user.userId }) });
    } catch (error) {
        console.error("[Reviews] Reply error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your answer." });
    }
}

export async function reportReview(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, REVIEW_LIMITS.reportMax) : "";
        const me = toObjectId(req.user.userId);
        const updated = await UserReview.findOneAndUpdate(
            { _id: req.params.id, "reports.userId": { $ne: me }, reviewer: { $ne: me } },
            { $push: { reports: { userId: me, reason, at: new Date() } }, $inc: { reportCount: 1 } },
            { returnDocument: "after" }
        ).lean();
        if (!updated) return res.status(200).json({ success: true, already: true });
        if (updated.reportCount >= REVIEW_LIMITS.autoHideReports && updated.status === "visible") await UserReview.updateOne({ _id: updated._id }, { $set: { status: "hidden" } });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Reviews] Report error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your report." });
    }
}

/* --------------------------------------------------
   Admin
-------------------------------------------------- */

export async function adminListReviews(req, res) {
    try {
        const page = intParam(req.query.page, 1, 1, 1000);
        const limit = intParam(req.query.limit, 20, 1, 50);
        const filter = {};
        if (isReviewService(req.query.service)) filter.service = req.query.service;
        if (["visible", "hidden"].includes(req.query.status)) filter.status = req.query.status;
        if (["profile", "deal"].includes(req.query.kind)) filter.kind = req.query.kind;
        if (req.query.reported === "true") filter.reportCount = { $gt: 0 };
        const q = String(req.query.q || "").trim().slice(0, 80);
        if (q) filter.comment = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
        const [reviews, total] = await Promise.all([
            UserReview.find(filter).populate("reviewer", PERSON_FIELDS).populate("reviewedUser", PERSON_FIELDS).sort(req.query.reported === "true" ? { reportCount: -1, createdAt: -1 } : { createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            UserReview.countDocuments(filter),
        ]);
        return res.status(200).json({
            success: true,
            reviews: reviews.map((review) => ({
                ...toReviewView(review),
                status: review.status,
                reportCount: review.reportCount || 0,
                reports: (review.reports || []).slice(-5).map((report) => ({ reason: report.reason, at: report.at })),
                reviewed: shortPerson(review.reviewedUser),
            })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Reviews] Admin list error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the reviews." });
    }
}

export async function adminSetReview(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        if (req.method === "DELETE") {
            const result = await UserReview.deleteOne({ _id: req.params.id });
            return result.deletedCount ? res.status(200).json({ success: true }) : notFound(res, "Review not found.");
        }
        const status = req.body?.status;
        if (!["visible", "hidden"].includes(status)) return res.status(400).json({ success: false, message: "Choose visible or hidden." });
        const set = { status, ...(status === "visible" && req.body?.clearReports ? { reports: [], reportCount: 0 } : {}) };
        const updated = await UserReview.findOneAndUpdate({ _id: req.params.id }, { $set: set }, { returnDocument: "after" }).lean();
        return updated ? res.status(200).json({ success: true, status: updated.status }) : notFound(res, "Review not found.");
    } catch (error) {
        console.error("[Reviews] Admin update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update this review." });
    }
}
