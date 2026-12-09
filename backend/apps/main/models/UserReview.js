// backend/apps/main/models/UserReview.js
//
// One review system for every service (property, vehicles, workers, driver,
// transporter). Two kinds:
//   profile  the client's overall review of a provider's profile in a service:
//            once per client, per provider, per service (it can be edited).
//   deal     one rent, sale, job, ride or transport: once per deal and side,
//            as many as deals. "Verified" on the pages.
// role is the role of the reviewed user: "provider" (owner, worker, driver,
// transporter) or "client". Profile reviews always rate a provider.
// Hidden reviews (admin) are left out of every average and list.

import mongoose from "mongoose";

const ObjectId = mongoose.Schema.Types.ObjectId;

export const REVIEW_SERVICES = ["property", "vehicles", "workers", "driver", "transporter", "courier", "restaurant"];
export const REVIEW_KINDS = ["profile", "deal"];
export const REVIEW_ROLES = ["provider", "client"];
export const REVIEW_STATUSES = ["visible", "hidden"];

const userReviewSchema = new mongoose.Schema(
    {
        service: { type: String, enum: REVIEW_SERVICES, required: true },
        kind: { type: String, enum: REVIEW_KINDS, required: true },
        role: { type: String, enum: REVIEW_ROLES, required: true },
        reviewer: { type: ObjectId, ref: "User", required: true, index: true },
        reviewedUser: { type: ObjectId, ref: "User", required: true },
        // deal only: what was reviewed ("ride", "trip", "transport", "deal").
        subject: {
            type: { type: String, default: null },
            id: { type: ObjectId, default: null },
            title: { type: String, default: "", maxlength: 200 },
            link: { type: String, default: "", maxlength: 300 },
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: { validator: Number.isInteger, message: "Rating must be a whole number between 1 and 5." },
        },
        // Optional details, 1..5 each (punctuality, quality, value...).
        criteria: { type: Map, of: Number, default: undefined },
        comment: { type: String, default: "", trim: true, maxlength: 1000 },
        reply: {
            text: { type: String, default: "", trim: true, maxlength: 500 },
            at: { type: Date, default: null },
        },
        status: { type: String, enum: REVIEW_STATUSES, default: "visible" },
        reports: [
            {
                _id: false,
                userId: { type: ObjectId, ref: "User" },
                reason: { type: String, default: "", maxlength: 300 },
                at: { type: Date, default: Date.now },
            },
        ],
        reportCount: { type: Number, default: 0 },
        editedAt: { type: Date, default: null },
        // Reviews copied from the old per-service collections.
        legacy: {
            source: { type: String, default: null },
            id: { type: ObjectId, default: null },
        },
    },
    { timestamps: true, collection: "user_reviews" }
);

// One profile review per client, provider and service.
userReviewSchema.index(
    { service: 1, reviewer: 1, reviewedUser: 1 },
    { unique: true, partialFilterExpression: { kind: "profile" }, name: "one_profile_review" }
);
// One deal review per deal, side and reviewed person (a driver rates each passenger of a trip).
userReviewSchema.index(
    { service: 1, "subject.type": 1, "subject.id": 1, reviewer: 1, reviewedUser: 1 },
    { unique: true, partialFilterExpression: { kind: "deal" }, name: "one_deal_review" }
);
userReviewSchema.index({ "legacy.source": 1, "legacy.id": 1 }, { unique: true, partialFilterExpression: { "legacy.id": { $type: "objectId" } }, name: "legacy_review" });
userReviewSchema.index({ service: 1, reviewedUser: 1, role: 1, status: 1, createdAt: -1 });
userReviewSchema.index({ service: 1, status: 1, createdAt: -1 });
userReviewSchema.index({ reportCount: -1, createdAt: -1 });

export default mongoose.models.UserReview || mongoose.model("UserReview", userReviewSchema);
