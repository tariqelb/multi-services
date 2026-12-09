// backend/apps/courier/models/DeliveryOffer.js
// A delivery man's answer to a request: his price, when he can pick up, a
// message. One per delivery man and request (he can change it).

import mongoose from "mongoose";

import { OFFER_STATUSES } from "../utils/deliveryOptions.js";

const deliveryOfferSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryRequest", required: true, index: true },
        courierId: { type: mongoose.Schema.Types.ObjectId, ref: "CourierProfile", required: true },
        courierUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        price: { type: Number, required: true, min: 1 },
        availableAt: { type: Date, default: null },
        message: { type: String, default: "", maxlength: 300 },
        status: { type: String, enum: OFFER_STATUSES, default: "pending", index: true },
        answeredAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "delivery_offers" }
);

deliveryOfferSchema.index({ requestId: 1, courierId: 1 }, { unique: true });

export default mongoose.models.DeliveryOffer || mongoose.model("DeliveryOffer", deliveryOfferSchema);
