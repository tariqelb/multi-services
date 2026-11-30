// backend/apps/workers/models/WorkerExternalProfile.js
//
// Workers and artisans published on other Moroccan websites (Mo9ef,
// Khadamat Services, 7rafti...), collected by the administrators
// (Admin > Daily worker > External profiles) and shown in
// Daily worker > External profiles. A card opens the profile on its website.
// Contact details are NOT copied: visitors contact the worker there.

import mongoose from "mongoose";

const workerExternalProfileSchema = new mongoose.Schema(
    {
        sourceUrl: { type: String, required: true },
        sourceDomain: { type: String, required: true },
        sourceName: { type: String, default: "" },
        sourceListingId: { type: String, default: "" },

        title: { type: String, default: "" },
        description: { type: String, default: "" },
        // Photo of the worker or of his work (optional: many profiles have none).
        imageUrl: { type: String, default: "" },
        imageUrls: { type: [String], default: [] },

        // Trade of the worker list ("plumber"...), "other" with tradeText when unknown.
        trade: { type: String, default: "" },
        tradeText: { type: String, default: "" },

        // Price shown on the profile, when there is one ("200 MAD / day").
        price: { type: Number, default: null },
        currency: { type: String, default: "MAD" },
        priceUnit: { type: String, default: "" },

        city: { type: String, default: "" },
        neighborhood: { type: String, default: "" },

        // Rating shown by the website (0-5) and its number of reviews, when published.
        rating: { type: Number, default: null },
        reviewCount: { type: Number, default: null },

        publishedAt: { type: Date, default: null },
        lastCheckedAt: { type: Date, default: Date.now },
        lastSeenAt: { type: Date, default: Date.now },
        contentHash: { type: String, default: "" },

        status: { type: String, enum: ["active", "unavailable", "error"], default: "active" },
        extractionMethod: { type: String, enum: ["metadata", "structured_data", "source_parser", "manual"], default: "metadata" },
        lastError: { type: String, default: "" },

        // Times a visitor opened the profile on its website.
        clicks: { type: Number, default: 0 },
        lastClickedAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "worker_external_profiles" }
);

// A profile of a website is stored once.
workerExternalProfileSchema.index({ sourceUrl: 1 }, { unique: true });
workerExternalProfileSchema.index({ status: 1, createdAt: -1 });
workerExternalProfileSchema.index({ sourceDomain: 1, lastSeenAt: -1 });
workerExternalProfileSchema.index({ status: 1, trade: 1, city: 1 });

export default mongoose.models.WorkerExternalProfile || mongoose.model("WorkerExternalProfile", workerExternalProfileSchema);
