// backend/apps/main/models/ServiceDeal.js
//
// A rent, sale or job done between a client and a provider, for the services
// that have no booking of their own (property, vehicles, daily worker).
// It unlocks the "deal" reviews of both sides (main/models/UserReview.js).
//   - the client declares it ("I rented this", "I hired this worker"), the
//     provider confirms or declines it;
//   - a daily worker job request with a chosen worker is confirmed at once
//     when the client marks it done.
// Taxi rides and transports are their own deals (their services keep them).

import mongoose from "mongoose";

const ObjectId = mongoose.Schema.Types.ObjectId;

export const DEAL_SERVICES = ["property", "vehicles", "workers"];
export const DEAL_ITEM_TYPES = ["property", "vehicle", "part", "job", "hire"];
export const DEAL_KINDS = ["rent", "sale", "job"];
export const DEAL_STATUSES = ["pending", "confirmed", "declined", "cancelled"];

const serviceDealSchema = new mongoose.Schema(
    {
        service: { type: String, enum: DEAL_SERVICES, required: true },
        itemType: { type: String, enum: DEAL_ITEM_TYPES, required: true },
        itemId: { type: ObjectId, default: null },
        kind: { type: String, enum: DEAL_KINDS, required: true },
        providerId: { type: ObjectId, ref: "User", required: true, index: true },
        clientId: { type: ObjectId, ref: "User", required: true, index: true },
        title: { type: String, default: "", maxlength: 200 },
        link: { type: String, default: "", maxlength: 300 },
        note: { type: String, default: "", trim: true, maxlength: 300 },
        status: { type: String, enum: DEAL_STATUSES, default: "pending", index: true },
        declaredBy: { type: String, enum: ["client", "provider"], default: "client" },
        answeredAt: { type: Date, default: null },
        confirmedAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "service_deals" }
);

serviceDealSchema.index({ service: 1, itemType: 1, itemId: 1, clientId: 1, status: 1 });
serviceDealSchema.index({ providerId: 1, status: 1, createdAt: -1 });

export default mongoose.models.ServiceDeal || mongoose.model("ServiceDeal", serviceDealSchema);
