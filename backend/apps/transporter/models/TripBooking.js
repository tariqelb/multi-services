// backend/apps/transporter/models/TripBooking.js
//
// A client asks for a place on a return trip: what (category, weight, size),
// from and to (the trip route or a part of it), a message. The transporter
// accepts (a transport job is created, same follow-up as a request) or refuses.

import mongoose from "mongoose";

import { BOOKING_STATUSES, LOAD_SIZES, TRANSPORT_SERVICES } from "../utils/transportOptions.js";

const tripBookingSchema = new mongoose.Schema(
    {
        tripId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportTrip", required: true, index: true },
        transporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", required: true },
        transporterUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        fromCity: { type: String, required: true, trim: true },
        toCity: { type: String, required: true, trim: true },
        pickupAddress: { type: String, default: "", maxlength: 160 },
        destinationAddress: { type: String, default: "", maxlength: 160 },
        door: { type: Boolean, default: false }, // door to door asked
        category: { type: String, enum: TRANSPORT_SERVICES, required: true },
        description: { type: String, default: "", maxlength: 400 },
        weightKg: { type: Number, default: null },
        items: { type: Number, default: null },
        loadSize: { type: String, enum: LOAD_SIZES, default: "few" },
        price: { type: Number, default: null }, // estimated from the trip price (null: to agree)
        message: { type: String, default: "", maxlength: 400 },
        legalConfirmed: { type: Boolean, default: false },
        status: { type: String, enum: BOOKING_STATUSES, default: "pending", index: true },
        answer: { type: String, default: "", maxlength: 300 }, // the transporter's words
        answeredAt: { type: Date, default: null },
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportRequest", default: null }, // the job
    },
    { timestamps: true, collection: "transport_trip_bookings" }
);

tripBookingSchema.index({ tripId: 1, clientId: 1, status: 1 });
tripBookingSchema.index({ createdAt: -1 });

export default mongoose.models.TripBooking || mongoose.model("TripBooking", tripBookingSchema);
