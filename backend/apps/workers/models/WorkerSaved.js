// backend/apps/workers/models/WorkerSaved.js
// Worker profiles a user saved for later (the bookmark on a worker's card or page).

import mongoose from "mongoose";

const workerSavedSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        workerId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkerProfile", required: true, index: true },
    },
    { timestamps: true, collection: "worker_saved" }
);

workerSavedSchema.index({ userId: 1, workerId: 1 }, { unique: true });
workerSavedSchema.index({ createdAt: -1 });

export default mongoose.models.WorkerSaved || mongoose.model("WorkerSaved", workerSavedSchema);
