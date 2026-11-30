// backend/apps/workers/models/WorkerJobResponse.js
//
// A worker's answer to a job request: "interested" (message, price, date)
// or "declined" (the request leaves his list; the client is not told).
// status: pending -> chosen (he sees the client's contact) | notChosen.

import mongoose from "mongoose";

const workerJobResponseSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkerJobRequest", required: true, index: true },
        requesterId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        workerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        workerProfileId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkerProfile", default: null },
        decision: { type: String, enum: ["interested", "declined"], required: true },
        message: { type: String, default: "" },
        price: { type: Number, default: null },
        priceType: { type: String, enum: ["day", "job"], default: "job" },
        availableFrom: { type: Date, default: null },
        status: { type: String, enum: ["pending", "chosen", "notChosen"], default: "pending" },
        chosenAt: { type: Date, default: null },
        readAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "worker_job_responses" }
);

workerJobResponseSchema.index({ requestId: 1, workerId: 1 }, { unique: true });

const WorkerJobResponse = mongoose.models.WorkerJobResponse || mongoose.model("WorkerJobResponse", workerJobResponseSchema);

export default WorkerJobResponse;
