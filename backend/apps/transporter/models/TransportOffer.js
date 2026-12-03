// backend/apps/transporter/models/TransportOffer.js
// A transporter's answer to a request: his price, when he can come, how many
// helpers, a message. One per transporter and request (he can change it).

import mongoose from "mongoose";

import { OFFER_STATUSES } from "../utils/transportOptions.js";

const transportOfferSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportRequest", required: true, index: true },
        transporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", required: true },
        transporterUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        price: { type: Number, required: true, min: 1 },
        availableAt: { type: Date, default: null },
        helpers: { type: Number, default: 0 },
        message: { type: String, default: "", maxlength: 300 },
        status: { type: String, enum: OFFER_STATUSES, default: "pending", index: true },
        answeredAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "transport_offers" }
);

transportOfferSchema.index({ requestId: 1, transporterId: 1 }, { unique: true });

export default mongoose.models.TransportOffer || mongoose.model("TransportOffer", transportOfferSchema);
