// backend/apps/courier/models/DeliveryAddress.js
// Addresses a client saved to fill a delivery request in one tap (home, work, a shop...).

import mongoose from "mongoose";

import { ADDRESS_LABELS } from "../utils/deliveryOptions.js";

const deliveryAddressSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        label: { type: String, enum: ADDRESS_LABELS, default: "other" },
        name: { type: String, default: "", trim: true, maxlength: 40 }, // "Mum's house", "The shop"
        city: { type: String, required: true, trim: true },
        address: { type: String, default: "", trim: true },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
        contactName: { type: String, default: "", trim: true },
        contactPhone: { type: String, default: "", trim: true },
        lastUsedAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "delivery_addresses" }
);

export default mongoose.models.DeliveryAddress || mongoose.model("DeliveryAddress", deliveryAddressSchema);
