// backend/apps/driver/models/RideOffer.js
// A driver's answer to a ride request: his price and when he can be there.

import mongoose from "mongoose";

import { OFFER_STATUSES } from "../utils/driverOptions.js";

const rideOfferSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "RideRequest", required: true, index: true },
        driverId: { type: mongoose.Schema.Types.ObjectId, ref: "DriverProfile", required: true },
        driverUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        price: { type: Number, required: true, min: 1 },
        etaMinutes: { type: Number, default: null }, // minutes to the pickup
        message: { type: String, default: "", maxlength: 200 },
        status: { type: String, enum: OFFER_STATUSES, default: "pending", index: true },
        answeredAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "driver_ride_offers" }
);

// One offer per driver and request (he can change his price).
rideOfferSchema.index({ requestId: 1, driverId: 1 }, { unique: true });

export default mongoose.models.RideOffer || mongoose.model("RideOffer", rideOfferSchema);
