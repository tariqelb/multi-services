// backend/apps/courier/models/CourierSaved.js
// Couriers a client saved for later (the bookmark).

import mongoose from "mongoose";

const courierSavedSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        courierId: { type: mongoose.Schema.Types.ObjectId, ref: "CourierProfile", required: true },
    },
    { timestamps: true, collection: "courier_saved" }
);

courierSavedSchema.index({ userId: 1, courierId: 1 }, { unique: true });
courierSavedSchema.index({ createdAt: -1 });

export default mongoose.models.CourierSaved || mongoose.model("CourierSaved", courierSavedSchema);
