// backend/apps/workers/models/WorkerMaterialRequest.js
//
// "I want to buy / rent your material": one request per buyer and listing
// (sent again after a decline or a cancel). When the seller accepts, both
// see each other's contact details, and the buyer sees the address.

import mongoose from "mongoose";

import { REQUEST_KINDS, REQUEST_STATUSES } from "../utils/materialOptions.js";

const workerMaterialRequestSchema = new mongoose.Schema(
    {
        materialId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkerMaterial", required: true, index: true },
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        requesterId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

        kind: { type: String, enum: REQUEST_KINDS, required: true },
        quantity: { type: Number, default: 1 },
        startDate: { type: Date, default: null },
        duration: { type: Number, default: null },
        delivery: { type: Boolean, default: false },
        message: { type: String, default: "" },

        status: { type: String, enum: REQUEST_STATUSES, default: "pending", index: true },
        answeredAt: { type: Date, default: null },
        readAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "worker_material_requests" }
);

workerMaterialRequestSchema.index({ materialId: 1, requesterId: 1 }, { unique: true });

export default mongoose.models.WorkerMaterialRequest || mongoose.model("WorkerMaterialRequest", workerMaterialRequestSchema);
