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
const whenText = (date) => new Date(date).toLocaleString("en-GB", { timeZone: "Africa/Casablanca", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const isParcel = (request) => request?.service === "parcel";

function newRequestTitle(request, offline) {
    if (isParcel(request)) return "New parcel to carry";
    if (offline) return "A client is waiting for a taxi";
    if (request.when === "scheduled") return "New booked ride";
    return request.kind === "intercity" ? "New city to city ride" : "New ride request";
}

/** New request: the matching drivers (`offline`: none was online, they are asked to go online). */
export function notifyNewRequest({ io, request, drivers = [], offline = false }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, drivers.map((driver) => driver.userId), { type: "request:new", requestId, service: request.service || "ride", when: request.when || "now" });
    return Promise.all(
        drivers.map((driver) =>
            quietly(
                notify(io, {
                    userId: driver.userId,
                    type: isParcel(request) ? "driver_parcel_request" : "driver_ride_request",
                    title: newRequestTitle(request, offline),
                    message: `${placeText(request.pickup)} → ${placeText(request.destination)}.${request.when === "scheduled" && request.scheduledAt ? ` Booked for ${whenText(request.scheduledAt)}.` : ""} ${offline ? "Go online and send your price." : "Send your price."}`,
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

/** The client chose a driver: him, and the drivers who sent another price. */
export function notifyOfferAccepted({ io, request, offer, otherDriverUserIds = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.driverUserId], { type: "offer:accepted", requestId });
    emitUpdate(io, otherDriverUserIds, { type: "request:closed", requestId });
    for (const userId of otherDriverUserIds) {
        quietly(
            notify(io, {
                userId,
                type: "driver_offer_closed",
                title: "The client chose another driver",
                message: `${placeText(request.pickup)} → ${placeText(request.destination)}: your price was not chosen this time.`,
                link: `/driver/rides/${requestId}`,
                data: { requestId },
            })
        );
    }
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

export function notifyOfferDeclined({ io, request, offer }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.driverUserId], { type: "offer:declined", requestId });
    return quietly(
        notify(io, {
            userId: offer.driverUserId,
            type: "driver_offer_declined",
            title: "Your price was declined",
            message: `The client declined your price of ${offer.price} MAD.`,
            link: `/driver/rides/${requestId}`,
            data: { requestId },
        })
    );
}

const STATUS_MESSAGES = {
    onTheWay: ["Your taxi is on the way", "The driver is coming to the pickup."],
    arrived: ["Your taxi is here", "The driver arrived at the pickup."],
    started: ["Ride started", "Have a good ride."],
    completed: ["Ride finished", "Thank you! Rate your driver."],
};

const PARCEL_STATUS_MESSAGES = {
    onTheWay: ["The driver is coming for your parcel", "He is on his way to the pickup place."],
    arrived: ["The driver is at the pickup place", "Give him the parcel."],
    started: ["Parcel picked up", "Your parcel is on its way."],
    completed: ["Parcel delivered", "Thank you! Rate your driver."],
};

/** The driver moved the ride on: the client. */
export function notifyRideStatus({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "ride:status", requestId, rideStatus: request.rideStatus });
    // The driver did it himself: his other pages refresh, without an alert.
    emitUpdate(io, [request.driverUserId], { type: "ride:status", requestId, rideStatus: request.rideStatus, self: true });
    const [title, message] = (isParcel(request) ? PARCEL_STATUS_MESSAGES : STATUS_MESSAGES)[request.rideStatus] || [];
    if (!title) return Promise.resolve();
    return quietly(notify(io, { userId: request.clientId, type: "driver_ride_status", title, message, link: `/driver/rides/${requestId}`, data: { requestId, rideStatus: request.rideStatus } }));
}

/** The chosen driver is close to the pickup (live position): the client, once per ride. */
export function notifyDriverNear({ io, request, meters }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "ride:near", requestId, meters });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "driver_ride_near",
            title: "Your taxi is less than 500 m away",
            message: `The driver is about ${Math.max(10, Math.round(meters / 10) * 10)} m from the pickup. Get ready.`,
            link: `/driver/rides/${requestId}`,
            data: { requestId, meters },
        })
    );
}

/** A request or ride was cancelled. `others`: drivers who sent a price (live only). */
export function notifyCancelled({ io, request, by, others = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    const actor = by === "driver" ? request.driverUserId : request.clientId;
    const other = by === "driver" ? request.clientId : request.driverUserId;
    emitUpdate(io, [actor], { type: "request:cancelled", requestId, by, self: true });
    emitUpdate(io, [other, ...others], { type: "request:cancelled", requestId, by });
    // Drivers who had sent a price for an open request.
    for (const userId of others) {
        quietly(
            notify(io, {
                userId,
                type: "driver_request_cancelled",
                title: "Request cancelled",
                message: `The client cancelled the request ${placeText(request.pickup)} → ${placeText(request.destination)}.`,
                link: `/driver/rides/${requestId}`,
                data: { requestId },
            })
        );
    }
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

export function notifyTripLeft({ io, trip, name = "" }, { notify = createAndEmitNotification } = {}) {
    const tripId = String(trip._id);
    emitUpdate(io, [trip.driverUserId], { type: "trip:left", tripId });
    return quietly(
        notify(io, {
            userId: trip.driverUserId,
            type: "driver_trip_left",
            title: "A passenger left your trip",
            message: `${name || "A client"} left the trip ${trip.fromCity} → ${trip.toCity}. The places are free again.`,
            link: `/driver/trips/${tripId}`,
            data: { tripId },
        })
    );
}

/** Scheduled ride soon: the driver and the client. */
export function notifyRideReminder({ io, request, minutes }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    const route = `${placeText(request.pickup)} → ${placeText(request.destination)}`;
    return Promise.all([
        quietly(
            notify(io, {
                userId: request.driverUserId,
                type: "driver_ride_reminder",
                title: isParcel(request) ? `Parcel to collect in ${minutes} minutes` : `Ride in ${minutes} minutes`,
                message: isParcel(request) ? `Collect the parcel: ${route}.` : `Pick up your client: ${route}.`,
                link: `/driver/rides/${requestId}`,
                data: { requestId },
            })
        ),
        quietly(
            notify(io, {
                userId: request.clientId,
                type: "driver_ride_reminder",
                title: `Your taxi in ${minutes} minutes`,
                message: `${route}. Your driver's phone is on the ride page.`,
                link: `/driver/rides/${requestId}`,
                data: { requestId },
            })
        ),
    ]);
}

/** The driver cancelled, removed someone or changed the trip: the passengers concerned. */
export function notifyTripPassengers({ io, trip, userIds = [], title, message, type = "driver_trip_update" }, { notify = createAndEmitNotification } = {}) {
    const tripId = String(trip._id);
    emitUpdate(io, userIds, { type: "trip:update", tripId });
    return Promise.all(userIds.map((userId) => quietly(notify(io, { userId, type, title, message, link: `/driver/trips/${tripId}`, data: { tripId } }))));
}

/** Scheduled ride soon, not confirmed yet: the chosen driver is asked to confirm. */
export function notifyConfirmAsk({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    return quietly(
        notify(io, {
            userId: request.driverUserId,
            type: "driver_ride_confirm",
            title: "Confirm your booked ride",
            message: `${whenText(request.scheduledAt)}: ${placeText(request.pickup)} → ${placeText(request.destination)}. Tell your client you will be there.`,
            link: `/driver/rides/${requestId}`,
            data: { requestId },
        })
    );
}

/** The chosen driver confirmed a scheduled ride: the client. */
export function notifyRideConfirmed({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId, request.driverUserId], { type: "ride:confirmed", requestId });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "driver_ride_confirmed",
            title: "Your driver confirmed",
            message: `He will be there on ${whenText(request.scheduledAt)}: ${placeText(request.pickup)}.`,
            link: `/driver/rides/${requestId}`,
            data: { requestId },
        })
    );
}

/** A chat message about a request: the other person (live + notification). */
export function notifyRideMessage({ io, request, message, toUserId, fromName = "" }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [toUserId], { type: "chat:message", requestId, driverId: String(message.driverId), messageId: String(message._id) });
    return quietly(
        notify(io, {
            userId: toUserId,
            type: "driver_ride_message",
            title: `${fromName || "New message"}${isParcel(request) ? " (parcel)" : ""}`,
            message: String(message.text).slice(0, 120),
            link: `/driver/rides/${requestId}`,
            data: { requestId, driverId: String(message.driverId) },
        })
    );
}
