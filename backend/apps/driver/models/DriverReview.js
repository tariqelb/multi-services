// backend/apps/driver/models/DriverReview.js
//
// Rating after a finished ride, both ways: the client rates the driver and
// the driver rates the client. One per ride and side. Same shape as the other
// services' reviews ({ reviewer, reviewedUser, rating, comment }).

import mongoose from "mongoose";

const driverReviewSchema = new mongoose.Schema(
    {
        rideId: { type: mongoose.Schema.Types.ObjectId, ref: "RideRequest", default: null },
        tripId: { type: mongoose.Schema.Types.ObjectId, ref: "SharedTrip", default: null },
        reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        reviewedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { type: String, enum: ["driver", "client"], required: true }, // role of the reviewed user
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: { validator: Number.isInteger, message: "Rating must be a whole number between 1 and 5." },
        },
        comment: { type: String, default: "", trim: true, maxlength: 600 },
    },
    { timestamps: true, collection: "driver_reviews" }
);

driverReviewSchema.index({ rideId: 1, reviewer: 1 }, { unique: true, partialFilterExpression: { rideId: { $type: "objectId" } } });
driverReviewSchema.index({ tripId: 1, reviewer: 1, reviewedUser: 1 }, { unique: true, partialFilterExpression: { tripId: { $type: "objectId" } } });
driverReviewSchema.index({ reviewedUser: 1, role: 1, createdAt: -1 });

export default mongoose.models.DriverReview || mongoose.model("DriverReview", driverReviewSchema);
