// backend/apps/driver/models/TaxiBlock.js
// A person blocked from the Taxi service by an admin:
//   scope "driver"  no driver profile: hidden, cannot go online, send prices or post trips
//   scope "client"  cannot ask for a taxi nor book a shared trip
// The rest of the account (other services) is not touched.

import mongoose from "mongoose";

const taxiBlockSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        scope: { type: String, enum: ["driver", "client"], required: true },
        reason: { type: String, default: "", maxlength: 500 },
        reportId: { type: mongoose.Schema.Types.ObjectId, ref: "TaxiReport", default: null },
        blockedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    { timestamps: true, collection: "taxi_blocks" }
);

taxiBlockSchema.index({ userId: 1, scope: 1 }, { unique: true });

export default mongoose.models.TaxiBlock || mongoose.model("TaxiBlock", taxiBlockSchema);
