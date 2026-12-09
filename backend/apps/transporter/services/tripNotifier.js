// backend/apps/transporter/services/tripNotifier.js
//
// Notifications of the return trips (same socket event as the requests:
// "transporter:update" with type "trip:..." / "booking:...").
// A failed notification never breaks the action that caused it.

import { createAndEmitNotification } from "../../main/services/NotificationService.js";
import { emitUpdate } from "./transportNotifier.js";

const quietly = (promise) => Promise.resolve(promise).catch((error) => console.error("[Transporter] Trip notify error:", error?.message || error));

export const tripLink = (trip) => `/transporter/trips/${trip._id}`;
export const tripRoute = (trip) => [trip.fromCity, ...(trip.stops || []), trip.toCity].filter(Boolean).join(" → ");
export const dayText = (date) => new Date(date).toLocaleDateString("en-GB", { timeZone: "Africa/Casablanca", weekday: "short", day: "numeric", month: "short" });

/** A new trip on their way: clients with a matching open request or a route alert. */
export function notifyTripMatches({ io, trip, requestClients = [], alertClients = [] }, { notify = createAndEmitNotification } = {}) {
    const tripId = String(trip._id);
    const route = `${trip.fromCity} → ${trip.toCity}`;
    const when = dayText(trip.departureAt);
    const sends = [
        ...requestClients.map(({ userId, requestId }) =>
            quietly(
                notify(io, {
                    userId,
                    type: "transport_trip_match",
                    title: "A truck goes your way",
                    message: `${route} on ${when}: a transporter has free space for your transport. Book it or contact him.`,
                    link: tripLink(trip),
                    data: { tripId, requestId: String(requestId) },
                })
            )
        ),
        ...alertClients.map((userId) =>
            quietly(
                notify(io, {
                    userId,
                    type: "transport_trip_alert",
                    title: "New return trip on your route",
                    message: `${tripRoute(trip)} on ${when}.`,
                    link: tripLink(trip),
                    data: { tripId },
                })
            )
        ),
    ];
    emitUpdate(io, [...requestClients.map((item) => item.userId), ...alertClients], { type: "trip:new", tripId });
    return Promise.all(sends);
}

/** A client booked a place: the transporter. */
export function notifyNewBooking({ io, trip, booking, name = "" }, { notify = createAndEmitNotification } = {}) {
    emitUpdate(io, [trip.transporterUserId], { type: "booking:new", tripId: String(trip._id), bookingId: String(booking._id) });
    return quietly(
        notify(io, {
            userId: trip.transporterUserId,
            type: "transport_trip_booking",
            title: "New booking on your trip",
            message: `${name || "A client"}: ${booking.fromCity} → ${booking.toCity}${booking.weightKg ? `, about ${booking.weightKg} kg` : ""}. Accept or refuse.`,
            link: tripLink(trip),
            data: { tripId: String(trip._id), bookingId: String(booking._id) },
        })
    );
}

/** The transporter answered: the client. */
export function notifyBookingAnswered({ io, trip, booking }, { notify = createAndEmitNotification } = {}) {
    const accepted = booking.status === "accepted";
    emitUpdate(io, [booking.clientId], { type: `booking:${booking.status}`, tripId: String(trip._id), bookingId: String(booking._id), requestId: booking.requestId ? String(booking.requestId) : null });
    return quietly(
        notify(io, {
            userId: booking.clientId,
            type: "transport_trip_booking_answer",
            title: accepted ? "Your booking was accepted" : "Your booking was refused",
            message: accepted
                ? `${booking.fromCity} → ${booking.toCity} on ${dayText(trip.departureAt)}. Follow your transport and call the transporter.`
                : `${booking.fromCity} → ${booking.toCity}${booking.answer ? `: “${booking.answer}”` : "."} Look at the other trips.`,
            link: accepted && booking.requestId ? `/transporter/requests/${booking.requestId}` : tripLink(trip),
            data: { tripId: String(trip._id), bookingId: String(booking._id) },
        })
    );
}

/** The client withdrew a pending booking: live update to the transporter. */
export function notifyBookingWithdrawn({ io, trip, booking }) {
    emitUpdate(io, [trip.transporterUserId], { type: "booking:cancelled", tripId: String(trip._id), bookingId: String(booking._id) });
}

/** The transporter cancelled or changed the date of his trip: the clients who booked. */
export function notifyTripClients({ io, trip, userIds = [], cancelled = false }, { notify = createAndEmitNotification } = {}) {
    emitUpdate(io, userIds, { type: cancelled ? "trip:cancelled" : "trip:changed", tripId: String(trip._id) });
    return Promise.all(
        [...new Set(userIds.map(String))].map((userId) =>
            quietly(
                notify(io, {
                    userId,
                    type: cancelled ? "transport_trip_cancelled" : "transport_trip_changed",
                    title: cancelled ? "A trip you booked was cancelled" : "The date of your trip changed",
                    message: cancelled ? `${trip.fromCity} → ${trip.toCity}: look at the other trips or post a request.` : `${trip.fromCity} → ${trip.toCity}: now on ${dayText(trip.departureAt)}.`,
                    link: tripLink(trip),
                    data: { tripId: String(trip._id) },
                })
            )
        )
    );
}
