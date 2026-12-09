// backend/apps/transporter/models/TransportTrip.js
//
// Return trip: a transporter goes (or comes back) between cities with free
// space in his vehicle and posts it: "Casablanca -> Agadir on the 15th, via
// Marrakech, 1200 kg free, 1 MAD per kg". Clients going that way book a part
// of it (the booking becomes a normal transport job) or call him.

import mongoose from "mongoose";

import { TRANSPORT_SERVICES, TRIP_PICKUP, TRIP_PRICE_MODES, TRIP_SPACE, TRIP_STATUSES, VEHICLE_FEATURES, VEHICLE_TYPES } from "../utils/transportOptions.js";

const transportTripSchema = new mongoose.Schema(
    {
        transporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", required: true, index: true },
        transporterUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        fromCity: { type: String, required: true, trim: true },
        toCity: { type: String, required: true, trim: true },
        stops: { type: [String], default: [] }, // cities on the way, in order
        route: { type: [String], default: [], index: true }, // from, stops..., to (search)
        departureAt: { type: Date, required: true, index: true },
        flexibleDays: { type: Number, default: 0 }, // ± days
        repeatWeekly: { type: Boolean, default: false }, // posted again for next week when done
        // Vehicle (copied from the profile when posted) and free space.
        vehicleType: { type: String, enum: VEHICLE_TYPES, default: "van" },
        features: { type: [{ type: String, enum: VEHICLE_FEATURES }], default: [] },
        capacityKg: { type: Number, default: null }, // free kg (null: see "space")
        volumeM3: { type: Number, default: null },
        space: { type: String, enum: TRIP_SPACE, default: "half" },
        bookedKg: { type: Number, default: 0 }, // taken by accepted bookings
        goods: { type: [{ type: String, enum: TRANSPORT_SERVICES }], default: [] }, // what he accepts (none = anything)
        refused: { type: String, default: "", maxlength: 200 }, // what he does not take
        price: {
            mode: { type: String, enum: TRIP_PRICE_MODES, default: "agree" },
            amount: { type: Number, default: null },
            lastCall: { type: Number, default: null }, // lower price close to the date
        },
        pickup: { type: String, enum: TRIP_PICKUP, default: "depot" },
        doorFee: { type: Number, default: null }, // extra for door to door
        note: { type: String, default: "", maxlength: 400 },
        status: { type: String, enum: TRIP_STATUSES, default: "open", index: true },
        statusBeforeHidden: { type: String, default: null },
        // Counters
        views: { type: Number, default: 0 },
        contacts: { type: Number, default: 0 }, // call / WhatsApp clicks
        bookings: { type: Number, default: 0 }, // bookings received
        accepted: { type: Number, default: 0 },
        alerted: { type: Number, default: 0 }, // clients told when it was posted
        repeatedFrom: { type: mongoose.Schema.Types.ObjectId, ref: "TransportTrip", default: null },
    },
    { timestamps: true, collection: "transport_trips" }
);

transportTripSchema.index({ status: 1, departureAt: 1 });
transportTripSchema.index({ createdAt: -1 });

export default mongoose.models.TransportTrip || mongoose.model("TransportTrip", transportTripSchema);
