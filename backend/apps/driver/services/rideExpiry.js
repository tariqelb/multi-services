// backend/apps/driver/services/rideExpiry.js
// Requests that waited too long for offers become "expired" (their pending
// offers too), and finished shared trips are closed. Scheduled rides: the
// driver is asked to confirm ahead (12 h before), then both get a reminder.

import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import SharedTrip from "../models/SharedTrip.js";
import { notifyConfirmAsk, notifyExpired, notifyRideReminder } from "./rideNotifier.js";
import { LIMITS } from "../utils/driverOptions.js";

export async function expireRideRequests({ io, now = new Date(), RequestModel = RideRequest, OfferModel = RideOffer, TripModel = SharedTrip } = {}) {
    const due = await RequestModel.find({ status: "open", expiresAt: { $lte: now } }).select("_id clientId").limit(500).lean();
    if (due.length) {
        const ids = due.map((request) => request._id);
        await RequestModel.updateMany({ _id: { $in: ids }, status: "open" }, { $set: { status: "expired" } });
        await OfferModel.updateMany({ requestId: { $in: ids }, status: "pending" }, { $set: { status: "expired" } });
        notifyExpired({ io, requests: due });
    }
    // Shared trips left more than a day ago and never closed by the driver.
    const trips = await TripModel.updateMany(
        { status: { $in: ["open", "full", "departed"] }, departureAt: { $lte: new Date(now.getTime() - 86400000) } },
        { $set: { status: "completed" } }
    );
    // Scheduled rides with a driver, soon: one reminder to both.
    const soon = await RequestModel.find({
        when: "scheduled",
        status: "accepted",
        rideStatus: "accepted",
        reminderSentAt: null,
        scheduledAt: { $gt: now, $lte: new Date(now.getTime() + LIMITS.reminderMinutes * 60000) },
    })
        .select("_id service clientId driverUserId pickup destination scheduledAt")
        .limit(200)
        .lean();
    let reminders = 0;
    for (const request of soon) {
        const marked = await RequestModel.updateOne({ _id: request._id, reminderSentAt: null }, { $set: { reminderSentAt: now } });
        if (marked && marked.modifiedCount === 0) continue;
        reminders += 1;
        notifyRideReminder({ io, request, minutes: Math.max(1, Math.round((new Date(request.scheduledAt).getTime() - now.getTime()) / 60000)) });
    }
    // Scheduled rides with a driver who did not confirm yet: ask him once.
    const toConfirm = await RequestModel.find({
        when: "scheduled",
        status: "accepted",
        rideStatus: "accepted",
        driverConfirmedAt: null,
        confirmAskedAt: null,
        scheduledAt: { $gt: now, $lte: new Date(now.getTime() + LIMITS.confirmAskHours * 3600000) },
    })
        .select("_id service driverUserId pickup destination scheduledAt")
        .limit(200)
        .lean();
    let confirmAsks = 0;
    for (const request of toConfirm || []) {
        const marked = await RequestModel.updateOne({ _id: request._id, confirmAskedAt: null }, { $set: { confirmAskedAt: now } });
        if (marked && marked.modifiedCount === 0) continue;
        confirmAsks += 1;
        notifyConfirmAsk({ io, request });
    }
    return { expired: due.length, tripsClosed: trips?.modifiedCount || 0, reminders, confirmAsks };
}
