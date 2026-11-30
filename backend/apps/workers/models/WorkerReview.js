// backend/apps/workers/models/WorkerReview.js
//
// Review of a daily worker: 1 to 5 stars and a comment, one per person and
// worker (the reviewer can change or delete it). Kept apart from the
// property and vehicle reviews: a good plumber is not always a good landlord.

import mongoose from "mongoose";

const workerReviewSchema = new mongoose.Schema(
    {
        reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        reviewedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: { validator: Number.isInteger, message: "Rating must be a whole number between 1 and 5." },
        },
        comment: { type: String, required: true, trim: true, minlength: 3, maxlength: 1000 },
    },
    { timestamps: true, collection: "worker_reviews" }
);

workerReviewSchema.index({ reviewer: 1, reviewedUser: 1 }, { unique: true });
workerReviewSchema.index({ reviewedUser: 1, createdAt: -1 });

export default mongoose.models.WorkerReview || mongoose.model("WorkerReview", workerReviewSchema);
