// backend/apps/workers/models/WorkerStatEvent.js
//
// One document per counted event of the Daily worker service, for the admin
// statistics (Daily worker › Statistics):
//   kind "view"      a worker profile, a material listing or a wanted ad opened
//   kind "contact"   call / WhatsApp button pressed (worker, material seller, wanted poster)
//   kind "external"  a worker profile of another website (Mo9ef, 7rafti...) opened
//   kind "search"    a search of workers with a trade and/or a city (demand signal)
// Owners opening their own pages and bots are not counted.

import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

export const STAT_KINDS = ["view", "contact", "external", "search"];
export const STAT_ITEM_TYPES = ["worker", "material", "wanted", "external", "search"];
export const CONTACT_CHANNELS = ["phone", "whatsapp"];

const workerStatEventSchema = new mongoose.Schema(
    {
        kind: { type: String, enum: STAT_KINDS, required: true },
        itemType: { type: String, enum: STAT_ITEM_TYPES, required: true },
        itemId: { type: ObjectId, default: null },
        ownerId: { type: ObjectId, ref: "User", default: null },
        userId: { type: ObjectId, ref: "User", default: null },
        visitorKey: { type: String, required: true, maxlength: 140 },
        channel: { type: String, enum: [...CONTACT_CHANNELS, ""], default: "" },

        // Copy at the time of the event (charts by trade, city, category...).
        title: { type: String, default: "", maxlength: 200 },
        trade: { type: String, default: "" },
        category: { type: String, default: "" },
        city: { type: String, default: "" },
        sourceDomain: { type: String, default: "" },
        // Searches: how many workers were found (0 = demand not met).
        results: { type: Number, default: null },
        referrer: { type: String, default: "", maxlength: 500 },
    },
    { timestamps: { createdAt: true, updatedAt: false }, versionKey: false, collection: "worker_stat_events" }
);

workerStatEventSchema.index({ kind: 1, createdAt: -1 });
workerStatEventSchema.index({ kind: 1, itemId: 1, visitorKey: 1, createdAt: -1 });
workerStatEventSchema.index({ kind: 1, trade: 1, city: 1, createdAt: -1 });

export default mongoose.models.WorkerStatEvent || mongoose.model("WorkerStatEvent", workerStatEventSchema);
