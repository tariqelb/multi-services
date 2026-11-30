// backend/apps/workers/models/WorkerMaterial.js
//
// Material market: a tool, machine or leftover material, new or used,
// for sale and / or for rent. Anyone signed in can publish.
// The address and map link stay private: the seller's contact and the place
// are shared only with buyers whose request he accepts (WorkerMaterialRequest).

import mongoose from "mongoose";

import { CONDITIONS, DELIVERY_MODES, MATERIAL_STATUSES, PRICE_FOR, RENT_UNITS } from "../utils/materialOptions.js";

const imageSchema = new mongoose.Schema({ filename: String, path: String }, { _id: false });

const workerMaterialSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

        title: { type: String, required: true, trim: true },
        description: { type: String, default: "" },
        category: { type: String, required: true, index: true },
        customCategory: { type: String, default: "" },
        brand: { type: String, default: "" },
        model: { type: String, default: "" },
        condition: { type: String, enum: CONDITIONS, required: true },

        quantity: { type: Number, default: 1, min: 1 },
        priceFor: { type: String, enum: PRICE_FOR, default: "unit" },

        forSale: {
            enabled: { type: Boolean, default: false },
            price: { type: Number, default: null },
            negotiable: { type: Boolean, default: false },
        },
        forRent: {
            enabled: { type: Boolean, default: false },
            price: { type: Number, default: null },
            unit: { type: String, enum: RENT_UNITS, default: "day" },
            deposit: { type: Number, default: null },
            minDuration: { type: Number, default: 1 },
        },

        delivery: {
            mode: { type: String, enum: DELIVERY_MODES, default: "pickup" },
            fee: { type: Number, default: null },
            note: { type: String, default: "" },
        },

        city: { type: String, required: true, trim: true },
        neighborhood: { type: String, default: "" },
        address: { type: String, default: "" }, // private
        mapLink: { type: String, default: "" }, // private

        images: { type: [imageSchema], default: [] },

        status: { type: String, enum: MATERIAL_STATUSES, default: "available", index: true },
        statusChangedAt: { type: Date, default: Date.now },
        views: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "worker_materials" }
);

workerMaterialSchema.index({ status: 1, createdAt: -1 });
workerMaterialSchema.index({ status: 1, category: 1, city: 1 });

export default mongoose.models.WorkerMaterial || mongoose.model("WorkerMaterial", workerMaterialSchema);
