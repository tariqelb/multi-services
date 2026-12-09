// backend/apps/transporter/models/TransportRequest.js
//
// A client asks to move something: from -> to (inside the city or to another
// city), now or on a date, what (category, description, weight, size),
// floors and lift, helpers. Transporters answer with their price; the client
// accepts one and follows the job until the delivery.

import mongoose from "mongoose";

import { CANCEL_REASONS, JOB_STATUSES, LOAD_SIZES, REQUEST_KINDS, REQUEST_STATUSES, REQUEST_WHEN, TRANSPORT_EXTRAS, TRANSPORT_SERVICES, VEHICLE_TYPES } from "../utils/transportOptions.js";

const placeSchema = new mongoose.Schema(
    {
        city: { type: String, required: true, trim: true },
        address: { type: String, default: "", trim: true },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        floor: { type: Number, default: 0 }, // 0 = ground floor
        elevator: { type: Boolean, default: false },
    },
    { _id: false }
);

const transportRequestSchema = new mongoose.Schema(
    {
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        // Sent to one transporter only (from his page).
        directTransporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", default: null },
        pickup: { type: placeSchema, required: true },
        destination: { type: placeSchema, required: true },
        kind: { type: String, enum: REQUEST_KINDS, required: true, index: true },
        distanceKm: { type: Number, default: null },
        when: { type: String, enum: REQUEST_WHEN, default: "now" },
        scheduledAt: { type: Date, default: null },
        flexibleDate: { type: Boolean, default: false },
        // What to move
        category: { type: String, enum: TRANSPORT_SERVICES, required: true, index: true },
        description: { type: String, default: "", maxlength: 600 },
        weightKg: { type: Number, default: null },
        loadSize: { type: String, enum: LOAD_SIZES, default: "small" },
        helpersNeeded: { type: Number, default: 0 },
        extras: { type: [{ type: String, enum: TRANSPORT_EXTRAS }], default: [] },
        vehicleType: { type: String, enum: [...VEHICLE_TYPES, ""], default: "" },
        budget: { type: Number, default: null },
        note: { type: String, default: "", maxlength: 400 },
        // Offers -> one accepted
        status: { type: String, enum: REQUEST_STATUSES, default: "open", index: true },
        expiresAt: { type: Date, required: true, index: true },
        notifiedTransporters: { type: [mongoose.Schema.Types.ObjectId], default: [] },
        offerId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportOffer", default: null },
        transporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", default: null, index: true },
        transporterUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
        price: { type: Number, default: null },
        // The job
        jobStatus: { type: String, enum: [...JOB_STATUSES, null], default: null },
        statusTimes: { type: Map, of: Date, default: {} },
        reminderSentAt: { type: Date, default: null },
        clientRated: { type: Boolean, default: false },
        transporterRated: { type: Boolean, default: false },
        cancelledBy: { type: String, enum: ["client", "transporter", "admin", "system", null], default: null },
        cancelReason: { type: String, enum: [...CANCEL_REASONS, null], default: null },
        // Booked on a return trip (the job of an accepted booking).
        tripId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportTrip", default: null, index: true },
        tripBookingId: { type: mongoose.Schema.Types.ObjectId, ref: "TripBooking", default: null },
    },
    { timestamps: true, collection: "transport_requests" }
);

transportRequestSchema.index({ status: 1, expiresAt: 1 });
transportRequestSchema.index({ transporterUserId: 1, jobStatus: 1 });
transportRequestSchema.index({ createdAt: -1 });

export default mongoose.models.TransportRequest || mongoose.model("TransportRequest", transportRequestSchema);
