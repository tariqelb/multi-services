// backend/apps/courier/models/DeliveryRequest.js
//
// A client asks for a delivery: pickup -> drop-off (inside the city or to a
// nearby town), now or at a time, what (category, size, weight), "buy for me"
// (shop, items, amount to advance), cash to collect, urgent. Delivery men
// answer with their price; the client accepts one and follows the delivery.
// The 4-digit code is given by the client to the recipient; the delivery man
// types it to close the delivery.

import mongoose from "mongoose";

import { CANCEL_REASONS, JOB_STATUSES, LOAD_SIZES, REQUEST_KINDS, REQUEST_STATUSES, REQUEST_WHEN, DELIVERY_EXTRAS, DELIVERY_SERVICES, VEHICLE_TYPES } from "../utils/deliveryOptions.js";

const placeSchema = new mongoose.Schema(
    {
        city: { type: String, required: true, trim: true },
        address: { type: String, default: "", trim: true },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        contactName: { type: String, default: "", trim: true }, // who gives / receives
        contactPhone: { type: String, default: "", trim: true },
    },
    { _id: false }
);

const deliveryRequestSchema = new mongoose.Schema(
    {
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        // Sent to one courier only (from his page).
        directCourierId: { type: mongoose.Schema.Types.ObjectId, ref: "CourierProfile", default: null },
        pickup: { type: placeSchema, required: true },
        destination: { type: placeSchema, required: true },
        kind: { type: String, enum: REQUEST_KINDS, required: true, index: true },
        distanceKm: { type: Number, default: null },
        when: { type: String, enum: REQUEST_WHEN, default: "now" },
        scheduledAt: { type: Date, default: null },
        flexibleDate: { type: Boolean, default: false },
        // What to move
        category: { type: String, enum: DELIVERY_SERVICES, required: true, index: true },
        description: { type: String, default: "", maxlength: 600 },
        weightKg: { type: Number, default: null },
        loadSize: { type: String, enum: LOAD_SIZES, default: "small" },
        urgent: { type: Boolean, default: false },
        // "Buy for me": the delivery man buys and is paid back on delivery.
        errand: {
            buy: { type: Boolean, default: false },
            shop: { type: String, default: "", maxlength: 120 },
            items: { type: String, default: "", maxlength: 500 },
            amount: { type: Number, default: null }, // about how much to advance
        },
        cashToCollect: { type: Number, default: null }, // cash on delivery, paid back to the client
        estimate: { type: Number, default: null }, // shown to the client when he posted
        deliveryCode: { type: String, default: "" }, // the client gives it to the recipient
        codeTries: { type: Number, default: 0 }, // wrong codes typed by the delivery man
        confirmedByClient: { type: Boolean, default: false }, // closed by the client ("I received it")
        proofs: {
            pickup: { type: { path: String, filename: String, _id: false }, default: null },
            delivery: { type: { path: String, filename: String, _id: false }, default: null },
        },
        extras: { type: [{ type: String, enum: DELIVERY_EXTRAS }], default: [] },
        vehicleType: { type: String, enum: [...VEHICLE_TYPES, ""], default: "" },
        budget: { type: Number, default: null },
        note: { type: String, default: "", maxlength: 400 },
        // Offers -> one accepted
        status: { type: String, enum: REQUEST_STATUSES, default: "open", index: true },
        expiresAt: { type: Date, required: true, index: true },
        notifiedCouriers: { type: [mongoose.Schema.Types.ObjectId], default: [] },
        offerId: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryOffer", default: null },
        courierId: { type: mongoose.Schema.Types.ObjectId, ref: "CourierProfile", default: null, index: true },
        courierUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
        price: { type: Number, default: null },
        // The job
        jobStatus: { type: String, enum: [...JOB_STATUSES, null], default: null },
        statusTimes: { type: Map, of: Date, default: {} },
        reminderSentAt: { type: Date, default: null },
        clientRated: { type: Boolean, default: false },
        courierRated: { type: Boolean, default: false },
        cancelledBy: { type: String, enum: ["client", "courier", "admin", "system", null], default: null },
        cancelReason: { type: String, enum: [...CANCEL_REASONS, null], default: null },
    },
    { timestamps: true, collection: "delivery_requests" }
);

deliveryRequestSchema.index({ status: 1, expiresAt: 1 });
deliveryRequestSchema.index({ courierUserId: 1, jobStatus: 1 });
deliveryRequestSchema.index({ createdAt: -1 });

export default mongoose.models.DeliveryRequest || mongoose.model("DeliveryRequest", deliveryRequestSchema);
