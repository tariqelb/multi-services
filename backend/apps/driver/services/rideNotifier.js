// backend/apps/driver/services/rideNotifier.js
//
// Live updates and notifications of the Driver service.
//   socket "driver:update" { type, requestId | tripId, ... }  pages refresh at once
//   notifications (bell + list) for what a person must not miss.
// A failed notification never breaks the action that caused it.

import { createAndEmitNotification } from "../../main/services/NotificationService.js";

const quietly = (promise) => Promise.resolve(promise).catch((error) => console.error("[Driver] Notify error:", error?.message || error));

/** Live event to some users (no stored notification). */
export function emitUpdate(io, userIds = [], payload = {}) {
    if (!io) return;
    for (const id of new Set(userIds.filter(Boolean).map(String))) io.to(`user:${id}`).emit("driver:update", payload);
}

const placeText = (place) => [place?.address, place?.city].filter(Boolean).join(", ");

/** New request: the matching drivers. */
export function notifyNewRequest({ io, request, drivers = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, drivers.map((driver) => driver.userId), { type: "request:new", requestId });
    return Promise.all(
        drivers.map((driver) =>
            quietly(
                notify(io, {
                    userId: driver.userId,
                    type: "driver_ride_request",
                    title: request.kind === "intercity" ? "New city to city ride" : "New ride request",
                    message: `${placeText(request.pickup)} → ${placeText(request.destination)}. Send your price.`,
                    link: `/driver/rides/${requestId}`,
                    data: { requestId, kind: request.kind },
                })
            )
        )
    );
}

/** A driver sent (or changed) a price: the client. */
export function notifyNewOffer({ io, request, offer, driverName = "" }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "offer:new", requestId, offerId: String(offer._id) });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "driver_ride_offer",
            title: "New price for your ride",
            message: `${driverName || "A driver"} offers ${offer.price} MAD${offer.etaMinutes != null ? `, at the pickup in ${offer.etaMinutes} min` : ""}.`,
            link: `/driver/rides/${requestId}`,
            data: { requestId, offerId: String(offer._id) },
        })
    );
}

/** The client chose a driver: him (notification), the others (live only). */
export function notifyOfferAccepted({ io, request, offer, otherDriverUserIds = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.driverUserId], { type: "offer:accepted", requestId });
    emitUpdate(io, otherDriverUserIds, { type: "request:closed", requestId });
    return quietly(
        notify(io, {
            userId: offer.driverUserId,
            type: "driver_offer_accepted",
            title: "Your price was accepted",
            message: `Go to ${placeText(request.pickup)}. The client's phone is on the ride page.`,
            link: `/driver/rides/${requestId}`,
            data: { requestId },
        })
    );
}

export function notifyOfferDeclined({ io, request, offer }) {
    emitUpdate(io, [offer.driverUserId], { type: "offer:declined", requestId: String(request._id) });
}

const STATUS_MESSAGES = {
    onTheWay: ["Your taxi is on the way", "The driver is coming to the pickup."],
    arrived: ["Your taxi is here", "The driver arrived at the pickup."],
    started: ["Ride started", "Have a good ride."],
    completed: ["Ride finished", "Thank you! Rate your driver."],
};

/** The driver moved the ride on: the client. */
export function notifyRideStatus({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId, request.driverUserId], { type: "ride:status", requestId, rideStatus: request.rideStatus });
    const [title, message] = STATUS_MESSAGES[request.rideStatus] || [];
    if (!title) return Promise.resolve();
    return quietly(notify(io, { userId: request.clientId, type: "driver_ride_status", title, message, link: `/driver/rides/${requestId}`, data: { requestId, rideStatus: request.rideStatus } }));
}

/** A request or ride was cancelled. `others`: drivers who sent a price (live only). */
export function notifyCancelled({ io, request, by, others = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId, request.driverUserId, ...others], { type: "request:cancelled", requestId, by });
    // Accepted ride: the other side is told.
    if (!request.driverUserId) return Promise.resolve();
    const target = by === "driver" ? request.clientId : request.driverUserId;
    return quietly(
        notify(io, {
            userId: target,
            type: "driver_ride_cancelled",
            title: "Ride cancelled",
            message: by === "driver" ? "The driver cancelled the ride. You can ask again for a taxi." : "The client cancelled the ride.",
            link: `/driver/rides/${requestId}`,
            data: { requestId, by },
        })
    );
}

/** Requests that waited too long: their client (live only). */
export function notifyExpired({ io, requests = [] }) {
    for (const request of requests) emitUpdate(io, [request.clientId], { type: "request:expired", requestId: String(request._id) });
}

/* Shared trips */

export function notifyTripJoined({ io, trip, places, name = "" }, { notify = createAndEmitNotification } = {}) {
    const tripId = String(trip._id);
    emitUpdate(io, [trip.driverUserId], { type: "trip:joined", tripId });
    return quietly(
        notify(io, {
            userId: trip.driverUserId,
            type: "driver_trip_joined",
            title: "New passenger",
            message: `${name || "A client"} joined your trip ${trip.fromCity} → ${trip.toCity} (${places} place${places > 1 ? "s" : ""}).`,
            link: `/driver/trips/${tripId}`,
            data: { tripId },
        })
    );
}

export function notifyTripLeft({ io, trip }) {
    emitUpdate(io, [trip.driverUserId], { type: "trip:left", tripId: String(trip._id) });
}

/** The driver cancelled, removed someone or changed the trip: the passengers concerned. */
export function notifyTripPassengers({ io, trip, userIds = [], title, message, type = "driver_trip_update" }, { notify = createAndEmitNotification } = {}) {
    const tripId = String(trip._id);
    emitUpdate(io, userIds, { type: "trip:update", tripId });
    return Promise.all(userIds.map((userId) => quietly(notify(io, { userId, type, title, message, link: `/driver/trips/${tripId}`, data: { tripId } }))));
}
