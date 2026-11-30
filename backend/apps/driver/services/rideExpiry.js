// backend/apps/driver/services/rideExpiry.js
// Requests that waited too long for offers become "expired" (their pending
// offers too), and finished shared trips are closed.

import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import SharedTrip from "../models/SharedTrip.js";
import { notifyExpired } from "./rideNotifier.js";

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
    return { expired: due.length, tripsClosed: trips?.modifiedCount || 0 };
}
