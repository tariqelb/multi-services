// backend/apps/workers/models/WorkerMaterialWanted.js
//
// Material market, "Wanted" tab: someone looking for a tool or material he
// could not find ("I want to rent a concrete mixer in Agadir next week").
// Owners send an offer (WorkerMaterialOffer); when the poster accepts one,
// both see each other's contact details. Open for 30 days (reopen = +30).

import mongoose from "mongoose";

import { CONDITIONS, RENT_UNITS, WANTED_KINDS, WANTED_STATUSES } from "../utils/materialOptions.js";

const imageSchema = new mongoose.Schema({ filename: String, path: String }, { _id: false });

const workerMaterialWantedSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

        title: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        category: { type: String, required: true, index: true },
        customCategory: { type: String, default: "" },
        kind: { type: String, enum: WANTED_KINDS, required: true },
        conditions: { type: [{ type: String, enum: CONDITIONS }], default: [] }, // empty = any
        quantity: { type: Number, default: 1 },
        budget: { type: Number, default: null },
        neededFrom: { type: Date, default: null },
        duration: { type: Number, default: null },
        durationUnit: { type: String, enum: RENT_UNITS, default: "day" },
        delivery: { type: Boolean, default: false },

        city: { type: String, required: true, trim: true },
        neighborhood: { type: String, default: "" },
        images: { type: [imageSchema], default: [] },

        status: { type: String, enum: WANTED_STATUSES, default: "open", index: true },
        statusChangedAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, required: true, index: true },
        notifiedCount: { type: Number, default: 0 },
        views: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "worker_material_wanted" }
);

workerMaterialWantedSchema.index({ status: 1, expiresAt: 1, createdAt: -1 });

export default mongoose.models.WorkerMaterialWanted || mongoose.model("WorkerMaterialWanted", workerMaterialWantedSchema);
