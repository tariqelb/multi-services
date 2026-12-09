// backend/apps/transporter/models/TripAlert.js
// A client's route alert: "tell me when a truck goes from Agadir to Rabat".

import mongoose from "mongoose";

const tripAlertSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        fromCity: { type: String, default: "", trim: true }, // "" = any city
        toCity: { type: String, default: "", trim: true },
        active: { type: Boolean, default: true, index: true },
        sent: { type: Number, default: 0 },
        lastSentAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "transport_trip_alerts" }
);

tripAlertSchema.index({ userId: 1, fromCity: 1, toCity: 1 }, { unique: true });

export default mongoose.models.TripAlert || mongoose.model("TripAlert", tripAlertSchema);
