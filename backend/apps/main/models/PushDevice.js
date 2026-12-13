// backend/apps/main/models/PushDevice.js
//
// Phones that receive push notifications (Android app now, iPhone later):
// one Firebase Cloud Messaging token per installed app, linked to the
// signed-in user. Removed at logout, or when Firebase says it is no longer
// valid (app uninstalled).

import mongoose from "mongoose";

export const PUSH_PLATFORMS = ["android", "ios", "web"];

const pushDeviceSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        token: { type: String, required: true, unique: true },
        platform: { type: String, enum: PUSH_PLATFORMS, default: "android" },
        lastSeenAt: { type: Date, default: Date.now },
    },
    { timestamps: true, collection: "push_devices" },
);

export default mongoose.models.PushDevice || mongoose.model("PushDevice", pushDeviceSchema);
