// backend/apps/main/models/ShareEvent.js
//
// Sharing statistics (every service): "share" = someone pressed Share on an
// item (channel: whatsapp, facebook, telegram, copy, native = the phone's
// share sheet); "open" = a person (not a preview robot) opened a share link.

import mongoose from "mongoose";

export const SHARE_KINDS = ["share", "open"];
export const SHARE_CHANNELS = ["whatsapp", "facebook", "telegram", "copy", "native"];

const shareEventSchema = new mongoose.Schema(
    {
        kind: { type: String, enum: SHARE_KINDS, required: true },
        type: { type: String, required: true }, // property, vehicle, restaurant...
        itemId: { type: mongoose.Schema.Types.ObjectId, required: true },
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        channel: { type: String, default: "" },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        // Hash of the visitor (IP + browser): one count per visitor and item every few minutes.
        visitorKey: { type: String, default: "" },
    },
    { timestamps: { createdAt: true, updatedAt: false }, collection: "share_events" },
);

shareEventSchema.index({ createdAt: -1 });
shareEventSchema.index({ ownerId: 1, kind: 1 });
shareEventSchema.index({ type: 1, itemId: 1, kind: 1 });
shareEventSchema.index({ visitorKey: 1, itemId: 1, kind: 1, createdAt: -1 });

export default mongoose.models.ShareEvent || mongoose.model("ShareEvent", shareEventSchema);
