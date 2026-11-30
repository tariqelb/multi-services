// backend/apps/workers/models/WorkerMaterialOffer.js
//
// An owner's answer to a wanted ad: "I have one: 900 MAD, good condition".
// One offer per owner and ad (sent again after a decline or a cancel).
// Accepted: both see each other's phone / WhatsApp.

import mongoose from "mongoose";

import { CONDITIONS, OFFER_STATUSES, OFFER_UNITS, REQUEST_KINDS } from "../utils/materialOptions.js";

const workerMaterialOfferSchema = new mongoose.Schema(
    {
        wantedId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkerMaterialWanted", required: true, index: true },
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }, // the poster
        sellerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

        kind: { type: String, enum: REQUEST_KINDS, required: true },
        price: { type: Number, required: true },
        priceUnit: { type: String, enum: OFFER_UNITS, default: "total" },
        condition: { type: String, enum: CONDITIONS, required: true },
        delivery: { type: Boolean, default: false },
        message: { type: String, default: "" },
        materialId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkerMaterial", default: null },

        status: { type: String, enum: OFFER_STATUSES, default: "pending", index: true },
        answeredAt: { type: Date, default: null },
        readAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "worker_material_offers" }
);

workerMaterialOfferSchema.index({ wantedId: 1, sellerId: 1 }, { unique: true });

export default mongoose.models.WorkerMaterialOffer || mongoose.model("WorkerMaterialOffer", workerMaterialOfferSchema);
