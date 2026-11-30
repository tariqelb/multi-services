// backend/apps/workers/models/WorkerJobRequest.js
//
// A client's job request: "I need a plumber in Agadir on Saturday morning".
// Matching workers are notified; they answer "interested" (message, price)
// or "not for me". The client chooses his worker(s): they see his contact
// details, and the request becomes "filled", then "completed" when done.

import mongoose from "mongoose";

import { BUDGET_TYPES, DATE_MODES, DURATIONS, JOB_MATERIALS, JOB_STATUSES, TIMES_OF_DAY } from "../utils/jobOptions.js";

const fileSchema = new mongoose.Schema(
    {
        filename: String,
        path: String,
        resourceType: String,
        name: String,
        size: Number,
        duration: Number,
    },
    { _id: false }
);

const workerJobRequestSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },

        trade: { type: String, required: true, index: true },
        customTrade: { type: String, default: "" },
        specialty: { type: String, default: "" },
        title: { type: String, required: true, trim: true },
        description: { type: String, default: "" },

        city: { type: String, required: true, trim: true, index: true },
        neighborhood: { type: String, default: "" },
        // Private until the client chooses a worker.
        address: { type: String, default: "" },
        mapLink: { type: String, default: "" },

        dateMode: { type: String, enum: DATE_MODES, default: "date" },
        date: { type: Date, default: null },
        timeOfDay: { type: String, enum: TIMES_OF_DAY, default: "any" },
        duration: { type: String, enum: DURATIONS, default: "day" },
        days: { type: Number, default: null },
        workersNeeded: { type: Number, default: 1, min: 1 },

        budgetType: { type: String, enum: BUDGET_TYPES, default: "quote" },
        budget: { type: Number, default: null },
        materials: { type: String, enum: JOB_MATERIALS, default: "discuss" },

        photos: { type: [fileSchema], default: [] },
        audio: { type: fileSchema, default: null },
        document: { type: fileSchema, default: null },

        status: { type: String, enum: JOB_STATUSES, default: "open", index: true },
        statusChangedAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, required: true, index: true },
        // Workers the client chose (user ids).
        chosenWorkers: { type: [mongoose.Schema.Types.ObjectId], default: [] },

        searchText: { type: String, default: "" },
        notifiedCount: { type: Number, default: 0 },
        // Daily summary: set once the request was included in one.
        digestSentAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "worker_job_requests" }
);

workerJobRequestSchema.index({ status: 1, trade: 1, city: 1, createdAt: -1 });

const WorkerJobRequest = mongoose.models.WorkerJobRequest || mongoose.model("WorkerJobRequest", workerJobRequestSchema);

export default WorkerJobRequest;
