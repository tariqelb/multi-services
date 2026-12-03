// backend/apps/transporter/services/transportExpiry.js
// Every few minutes: open requests whose time passed become "expired" (the
// client is told, pending prices close), and booked moves get a reminder to
// both people two hours before.

import TransportOffer from "../models/TransportOffer.js";
import TransportRequest from "../models/TransportRequest.js";
import { LIMITS } from "../utils/transportOptions.js";
import { notifyExpired, notifyReminder } from "./transportNotifier.js";

export async function expireTransportRequests({ io = null, now = new Date(), RequestModel = TransportRequest, OfferModel = TransportOffer } = {}) {
    const due = await RequestModel.find({ status: "open", expiresAt: { $lte: now } }).select("_id clientId pickup destination").limit(500).lean();
    let expired = 0;
    for (const request of due || []) {
        const result = await RequestModel.updateOne({ _id: request._id, status: "open" }, { $set: { status: "expired", "statusTimes.expired": now } });
        if (result && result.modifiedCount === 0) continue;
        expired += 1;
        await OfferModel.updateMany({ requestId: request._id, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        notifyExpired({ io, request });
    }

    // Booked moves soon: one reminder to the client and the transporter.
    const soon = await RequestModel.find({
        status: "accepted",
        jobStatus: "accepted",
        reminderSentAt: null,
        scheduledAt: { $gt: now, $lte: new Date(now.getTime() + LIMITS.reminderMinutes * 60000) },
    })
        .select("_id clientId transporterUserId pickup destination scheduledAt")
        .limit(200)
        .lean();
    let reminders = 0;
    for (const request of soon || []) {
        const marked = await RequestModel.updateOne({ _id: request._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
        if (marked && marked.modifiedCount === 0) continue;
        reminders += 1;
        notifyReminder({ io, request });
    }
    return { expired, reminders };
}
