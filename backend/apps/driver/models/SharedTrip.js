// backend/apps/driver/models/SharedTrip.js
//
// City to city trip shared by several clients: the driver posts
// "Agadir -> Marrakech, Tuesday 9:00, 4 places, 120 MAD per person" and
// clients join it until it is full.

import mongoose from "mongoose";

import { TRIP_STATUSES } from "../utils/driverOptions.js";

const passengerSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        places: { type: Number, default: 1, min: 1 },
        note: { type: String, default: "", maxlength: 200 },
        joinedAt: { type: Date, default: Date.now },
    },
    { _id: true }
);

const sharedTripSchema = new mongoose.Schema(
    {
        driverId: { type: mongoose.Schema.Types.ObjectId, ref: "DriverProfile", required: true, index: true },
        driverUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        fromCity: { type: String, required: true, trim: true, index: true },
        toCity: { type: String, required: true, trim: true, index: true },
        meetingPoint: { type: String, default: "", trim: true, maxlength: 200 },
        // Exact meeting point on the map (pin set by the driver), shown to the clients.
        meetingLocation: {
            lat: { type: Number, default: null },
            lng: { type: Number, default: null },
        },
        departureAt: { type: Date, required: true, index: true },
        places: { type: Number, required: true, min: 1, max: 8 }, // places offered to clients
        pricePerPerson: { type: Number, required: true, min: 1 },
        luggage: { type: Boolean, default: true },
        note: { type: String, default: "", maxlength: 300 },
        passengers: { type: [passengerSchema], default: [] },
        status: { type: String, enum: TRIP_STATUSES, default: "open", index: true },
    },
    { timestamps: true, collection: "driver_shared_trips" }
);

export default mongoose.models.SharedTrip || mongoose.model("SharedTrip", sharedTripSchema);
