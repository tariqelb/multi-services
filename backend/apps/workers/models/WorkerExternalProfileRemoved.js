// backend/apps/workers/models/WorkerExternalProfileRemoved.js
//
// Remembers worker profiles removed because they were no longer available on their
// website, so the collector does not add them back later (expired listings
// often stay in a website's sitemap for a while).
//
// Records expire automatically after one year.

import mongoose from "mongoose";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

const workerExternalProfileRemovedSchema = new mongoose.Schema(
    {
        sourceUrl: {
            type: String,
            required: true,
            unique: true,
        },

        sourceDomain: {
            type: String,
            default: "",
            index: true,
        },

        title: {
            type: String,
            default: "",
        },

        reason: {
            type: String,
            default: "",
        },

        removedBy: {
            type: String,
            default: "",
        },

        removedAt: {
            type: Date,
            default: Date.now,
            expires: ONE_YEAR_SECONDS,
        },
    },
    {
        timestamps: false,
        collection: "worker_external_profiles_removed",
    }
);

export default mongoose.models.WorkerExternalProfileRemoved ||
    mongoose.model("WorkerExternalProfileRemoved", workerExternalProfileRemovedSchema);
