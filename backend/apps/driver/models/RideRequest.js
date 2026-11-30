// backend/apps/driver/models/RideRequest.js
//
// A client asks for a taxi: pickup and destination, now or later. The client
// never sets the price: drivers answer with offers (RideOffer), the client
// accepts one. The accepted offer becomes the ride (rideStatus).

import mongoose from "mongoose";

import { CANCEL_REASONS, REQUEST_STATUSES, RIDE_KINDS, RIDE_STATUSES, RIDE_WHEN } from "../utils/driverOptions.js";

const placeSchema = new mongoose.Schema(
    {
        city: { type: String, required: true, trim: true },
        address: { type: String, default: "", trim: true },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
    },
    { _id: false }
);

const rideRequestSchema = new mongoose.Schema(
    {
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        kind: { type: String, enum: RIDE_KINDS, required: true },
        pickup: { type: placeSchema, required: true },
        destination: { type: placeSchema, required: true },
        distanceKm: { type: Number, default: null }, // straight line, when both points are known

        when: { type: String, enum: RIDE_WHEN, default: "now" },
        scheduledAt: { type: Date, default: null },
        passengers: { type: Number, default: 1, min: 1, max: 8 },
        luggage: { type: Boolean, default: false },
        note: { type: String, default: "", maxlength: 300 },
        // A request sent to one driver only (from his profile page).
        directDriverId: { type: mongoose.Schema.Types.ObjectId, ref: "DriverProfile", default: null },

        status: { type: String, enum: REQUEST_STATUSES, default: "open", index: true },
        expiresAt: { type: Date, required: true, index: true },
        notifiedDrivers: { type: [mongoose.Schema.Types.ObjectId], default: [] },

        // After an offer is accepted
        acceptedOfferId: { type: mongoose.Schema.Types.ObjectId, ref: "RideOffer", default: null },
        driverId: { type: mongoose.Schema.Types.ObjectId, ref: "DriverProfile", default: null, index: true },
        driverUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
        price: { type: Number, default: null },
        rideStatus: { type: String, enum: [...RIDE_STATUSES, ""], default: "" },
        statusTimes: { type: Map, of: Date, default: {} },
        cancelledBy: { type: String, enum: ["client", "driver", "system", ""], default: "" },
        cancelReason: { type: String, enum: [...CANCEL_REASONS, ""], default: "" },

        clientRated: { type: Boolean, default: false }, // the client rated the driver
        driverRated: { type: Boolean, default: false }, // the driver rated the client
    },
    { timestamps: true, collection: "driver_ride_requests" }
);

rideRequestSchema.index({ status: 1, expiresAt: 1, "pickup.city": 1 });

export default mongoose.models.RideRequest || mongoose.model("RideRequest", rideRequestSchema);
