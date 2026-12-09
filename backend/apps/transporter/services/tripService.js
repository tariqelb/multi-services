// backend/apps/transporter/services/tripService.js
//
// Return trips, the work behind the pages:
//   matchTrip        when a trip is posted: clients with an open request on
//                    that way and dates, and clients with a route alert, are told
//   releaseBooking   a job booked on a trip was cancelled: its space comes back
//   expireTrips      (every minute) trips past their date turn "done", pending
//                    bookings expire, weekly trips are posted for next week

import TransportRequest from "../models/TransportRequest.js";
import TransportTrip from "../models/TransportTrip.js";
import TripAlert from "../models/TripAlert.js";
import TripBooking from "../models/TripBooking.js";
import { areaCondition } from "../../main/utils/places.js";
import { TRIP_LIMITS } from "../utils/transportOptions.js";
import { alertMatches, requestFitsTrip, routeOf, tripEnd } from "../utils/tripValidation.js";
import { notifyTripMatches } from "./tripNotifier.js";
import { emitUpdate } from "./transportNotifier.js";

/** MongoDB condition: a city field on one of the route cities (metro areas included). */
export const onRoute = (route = []) => ({ $in: route.flatMap((city) => areaCondition(city).$in) });

/** Who to tell about a new trip (pure part done by requestFitsTrip / alertMatches). */
export async function matchTrip(trip, { io = null, now = new Date(), RequestModel = TransportRequest, AlertModel = TripAlert, TripModel = TransportTrip } = {}) {
    const route = trip.route?.length ? trip.route : routeOf(trip);
    const owner = String(trip.transporterUserId);

    const requests = await RequestModel.find({
        status: "open",
        kind: "intercity",
        directTransporterId: null,
        expiresAt: { $gt: now },
        clientId: { $ne: trip.transporterUserId },
        "pickup.city": onRoute(route),
        "destination.city": onRoute(route),
    })
        .select("clientId kind pickup destination when scheduledAt flexibleDate weightKg category")
        .limit(TRIP_LIMITS.maxAlertRecipients)
        .lean();
    const seen = new Set([owner]);
    const requestClients = [];
    for (const request of requests || []) {
        const userId = String(request.clientId);
        if (seen.has(userId) || !requestFitsTrip(request, trip, now)) continue;
        seen.add(userId);
        requestClients.push({ userId, requestId: request._id });
    }

    const alerts = await AlertModel.find({
        active: true,
        userId: { $ne: trip.transporterUserId },
        $and: [{ $or: [{ fromCity: "" }, { fromCity: onRoute(route) }] }, { $or: [{ toCity: "" }, { toCity: onRoute(route) }] }],
    })
        .select("userId fromCity toCity")
        .limit(TRIP_LIMITS.maxAlertRecipients)
        .lean();
    const alertClients = [];
    const alertIds = [];
    for (const alert of alerts || []) {
        if (!alertMatches(alert, { ...trip, route })) continue;
        alertIds.push(alert._id);
        const userId = String(alert.userId);
        if (seen.has(userId)) continue;
        seen.add(userId);
        alertClients.push(userId);
    }
    if (alertIds.length) await AlertModel.updateMany({ _id: { $in: alertIds } }, { $inc: { sent: 1 }, $set: { lastSentAt: now } });
    const alerted = requestClients.length + alertClients.length;
    if (alerted) await TripModel.updateOne({ _id: trip._id }, { $inc: { alerted } });
    notifyTripMatches({ io, trip, requestClients, alertClients });
    return { requests: requestClients.length, alerts: alertClients.length };
}

/** A job booked on a trip ended without delivery: the booking is cancelled, its kg come back. */
export async function releaseBooking(request, { io = null, BookingModel = TripBooking, TripModel = TransportTrip } = {}) {
    if (!request?.tripBookingId) return false;
    const booking = await BookingModel.findOneAndUpdate({ _id: request.tripBookingId, status: "accepted" }, { $set: { status: "cancelled" } }, { returnDocument: "after" }).lean();
    if (!booking) return false;
    const trip = await TripModel.findOneAndUpdate(
        { _id: booking.tripId },
        { $inc: { bookedKg: -(booking.weightKg || 0), accepted: -1 } },
        { returnDocument: "after" }
    ).lean();
    if (trip && trip.status === "full" && (!trip.capacityKg || trip.bookedKg < trip.capacityKg) && tripEnd(trip) > new Date()) {
        await TripModel.updateOne({ _id: trip._id, status: "full" }, { $set: { status: "open" } });
    }
    if (trip) emitUpdate(io, [trip.transporterUserId], { type: "trip:updated", tripId: String(trip._id) });
    return true;
}

/** Copy of a weekly trip for the next week (after `now`). */
export function nextWeekTrip(trip, now = new Date()) {
    let date = new Date(trip.departureAt);
    do date = new Date(date.getTime() + 7 * 86400000);
    while (date.getTime() <= now.getTime());
    return {
        transporterId: trip.transporterId,
        transporterUserId: trip.transporterUserId,
        fromCity: trip.fromCity,
        toCity: trip.toCity,
        stops: trip.stops || [],
        route: trip.route?.length ? trip.route : routeOf(trip),
        departureAt: date,
        flexibleDays: trip.flexibleDays || 0,
        repeatWeekly: true,
        vehicleType: trip.vehicleType,
        features: trip.features || [],
        capacityKg: trip.capacityKg ?? null,
        volumeM3: trip.volumeM3 ?? null,
        space: trip.space,
        goods: trip.goods || [],
        refused: trip.refused || "",
        price: trip.price || { mode: "agree" },
        pickup: trip.pickup,
        doorFee: trip.doorFee ?? null,
        note: trip.note || "",
        repeatedFrom: trip._id,
    };
}

export async function expireTrips({ io = null, now = new Date(), TripModel = TransportTrip, BookingModel = TripBooking, match = matchTrip } = {}) {
    // Candidates: date passed by more than the longest flexibility (+ done delay); checked one by one.
    const before = new Date(now.getTime() - TRIP_LIMITS.doneAfterHours * 3600000);
    const due = await TripModel.find({ status: { $in: ["open", "full"] }, departureAt: { $lte: before } }).limit(300).lean();
    let done = 0;
    let repeated = 0;
    let bookings = 0;
    for (const trip of due || []) {
        if (tripEnd(trip).getTime() > before.getTime()) continue;
        const result = await TripModel.updateOne({ _id: trip._id, status: { $in: ["open", "full"] } }, { $set: { status: "done" } });
        if (result && result.modifiedCount === 0) continue;
        done += 1;
        const pending = await BookingModel.find({ tripId: trip._id, status: "pending" }).select("clientId").lean();
        if (pending.length) {
            await BookingModel.updateMany({ tripId: trip._id, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
            bookings += pending.length;
            emitUpdate(io, pending.map((item) => item.clientId), { type: "booking:expired", tripId: String(trip._id) });
        }
        if (trip.repeatWeekly) {
            const already = await TripModel.exists({ repeatedFrom: trip._id });
            if (!already) {
                const next = await TripModel.create(nextWeekTrip(trip, now));
                repeated += 1;
                match(next.toObject ? next.toObject() : next, { io, now }).catch((error) => console.error("[Transporter] Weekly trip match:", error.message));
            }
        }
    }
    return { done, repeated, bookings };
}
