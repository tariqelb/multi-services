// backend/apps/transporter/models/TransporterReview.js
// Rating after a delivered job, both ways: the client rates the transporter,
// the transporter rates the client. One per job and side. Same shape as the
// other services' reviews ({ reviewer, reviewedUser, rating, comment }).

import mongoose from "mongoose";

const transporterReviewSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportRequest", required: true },
        reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        reviewedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, enum: ["transporter", "client"], required: true }, // role of the reviewed user
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: { validator: Number.isInteger, message: "Rating must be a whole number between 1 and 5." },
        },
        comment: { type: String, default: "", trim: true, maxlength: 600 },
    },
    { timestamps: true, collection: "transporter_reviews" }
);

transporterReviewSchema.index({ requestId: 1, reviewer: 1 }, { unique: true });
transporterReviewSchema.index({ reviewedUser: 1, role: 1, createdAt: -1 });

export default mongoose.models.TransporterReview || mongoose.model("TransporterReview", transporterReviewSchema);
