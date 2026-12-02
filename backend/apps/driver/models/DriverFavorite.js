// backend/apps/driver/models/DriverFavorite.js
// A client's favourite taxi drivers (to find them again and ask them directly).

import mongoose from "mongoose";

const driverFavoriteSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        driverId: { type: mongoose.Schema.Types.ObjectId, ref: "DriverProfile", required: true, index: true },
    },
    { timestamps: true, collection: "driver_favorites" }
);

driverFavoriteSchema.index({ userId: 1, driverId: 1 }, { unique: true });

export default mongoose.models.DriverFavorite || mongoose.model("DriverFavorite", driverFavoriteSchema);
