// backend/apps/transporter/models/TransportMessage.js
// Chat about a request between the client and one transporter (one thread per
// transporter): the price, the date, the floors, the items...

import mongoose from "mongoose";

const transportMessageSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "TransportRequest", required: true },
        transporterId: { type: mongoose.Schema.Types.ObjectId, ref: "TransporterProfile", required: true },
        transporterUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        from: { type: String, enum: ["client", "transporter"], required: true },
        text: { type: String, required: true, trim: true, maxlength: 500 },
        readAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "transport_messages" }
);

transportMessageSchema.index({ requestId: 1, transporterId: 1, createdAt: 1 });
transportMessageSchema.index({ createdAt: -1 });

export default mongoose.models.TransportMessage || mongoose.model("TransportMessage", transportMessageSchema);
