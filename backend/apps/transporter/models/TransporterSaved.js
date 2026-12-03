// backend/apps/transporter/models/TransporterSaved.js
// Transporters a client saved for later (the bookmark).

import mongoose from "mongoose";

const transporterSavedSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        transporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", required: true },
    },
    { timestamps: true, collection: "transporter_saved" }
);

transporterSavedSchema.index({ userId: 1, transporterId: 1 }, { unique: true });
transporterSavedSchema.index({ createdAt: -1 });

export default mongoose.models.TransporterSaved || mongoose.model("TransporterSaved", transporterSavedSchema);
