// backend/apps/courier/models/DeliveryMessage.js
// Chat about a request between the client and one courier (one thread per
// courier): the price, the time, the address, the items...

import mongoose from "mongoose";

const deliveryMessageSchema = new mongoose.Schema(
    {
        requestId: { type: mongoose.Schema.Types.ObjectId, ref: "DeliveryRequest", required: true },
        courierId: { type: mongoose.Schema.Types.ObjectId, ref: "CourierProfile", required: true },
        courierUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        from: { type: String, enum: ["client", "courier"], required: true },
        text: { type: String, required: true, trim: true, maxlength: 500 },
        readAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "delivery_messages" }
);

deliveryMessageSchema.index({ requestId: 1, courierId: 1, createdAt: 1 });
deliveryMessageSchema.index({ createdAt: -1 });

export default mongoose.models.DeliveryMessage || mongoose.model("DeliveryMessage", deliveryMessageSchema);
