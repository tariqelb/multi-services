// backend/apps/driver/models/RideMessage.js
//
// Chat about a ride request between the client and one driver (a thread per
// driver): to agree on the price, the time, where to wait or the parcel.

import mongoose from "mongoose";

const rideMessageSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "RideRequest", required: true },
        // The thread: this driver and the client of the request.
        driverId: { type: mongoose.Schema.Types.ObjectId, ref: "DriverProfile", required: true },
        driverUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        from: { type: String, enum: ["client", "driver"], required: true },
        text: { type: String, required: true, trim: true, maxlength: 500 },
        readAt: { type: Date, default: null }, // read by the other person
    },
    { timestamps: true, collection: "driver_ride_messages" }
);

rideMessageSchema.index({ requestId: 1, driverId: 1, createdAt: 1 });
rideMessageSchema.index({ createdAt: -1 });

export default mongoose.models.RideMessage || mongoose.model("RideMessage", rideMessageSchema);
