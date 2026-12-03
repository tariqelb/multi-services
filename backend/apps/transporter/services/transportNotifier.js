// backend/apps/transporter/services/transportNotifier.js
//
// Live updates and notifications of the Transporter service.
//   socket "transporter:update" { type, requestId, ... }  pages refresh at once
//   notifications (bell + list) for what a person must not miss.
// A failed notification never breaks the action that caused it.

import { createAndEmitNotification } from "../../main/services/NotificationService.js";

const quietly = (promise) => Promise.resolve(promise).catch((error) => console.error("[Transporter] Notify error:", error?.message || error));

/** Live event to some users (no stored notification). */
export function emitUpdate(io, userIds = [], payload = {}) {
    if (!io) return;
    for (const id of new Set(userIds.filter(Boolean).map(String))) io.to(`user:${id}`).emit("transporter:update", payload);
}

export const placeText = (place) => [place?.address, place?.city].filter(Boolean).join(", ");
export const whenText = (date) =>
    new Date(date).toLocaleString("en-GB", { timeZone: "Africa/Casablanca", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const link = (request) => `/transporter/requests/${request._id}`;
const routeText = (request) => `${placeText(request.pickup)} → ${placeText(request.destination)}`;

/** New request: the matching transporters who keep request alerts on. */
export function notifyNewRequest({ io, request, transporters = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, transporters.map((item) => item.userId), { type: "request:new", requestId, kind: request.kind, when: request.when });
    return Promise.all(
        transporters.map((item) =>
            quietly(
                notify(io, {
                    userId: item.userId,
                    type: "transport_request",
                    title: request.directTransporterId ? "A client asks you to move something" : request.kind === "intercity" ? "New city to city transport" : "New transport request",
                    message: `${routeText(request)}.${request.when === "scheduled" && request.scheduledAt ? ` On ${whenText(request.scheduledAt)}.` : ""}${request.weightKg ? ` About ${request.weightKg} kg.` : ""} Send your price.`,
                    link: link(request),
                    data: { requestId, kind: request.kind },
                })
            )
        )
    );
}

/** A transporter sent (or changed) his price: the client. */
export function notifyNewOffer({ io, request, offer, name = "" }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "offer:new", requestId, offerId: String(offer._id) });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "transport_offer",
            title: "New price for your transport",
            message: `${name || "A transporter"} offers ${offer.price} MAD${offer.availableAt ? `, on ${whenText(offer.availableAt)}` : ""}.`,
            link: link(request),
            data: { requestId, offerId: String(offer._id) },
        })
    );
}

/** The client accepted an offer: the chosen transporter (+ live update to the others). */
export function notifyOfferAccepted({ io, request, offer, others = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.transporterUserId, request.clientId, ...others], { type: "offer:accepted", requestId });
    return quietly(
        notify(io, {
            userId: offer.transporterUserId,
            type: "transport_offer_accepted",
            title: "Your price was accepted",
            message: `${routeText(request)} for ${offer.price} MAD. Call the client to agree on the details.`,
            link: link(request),
            data: { requestId },
        })
    );
}

/** The client declined an offer: that transporter. */
export function notifyOfferDeclined({ io, request, offer }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.transporterUserId], { type: "offer:declined", requestId });
    return quietly(
        notify(io, {
            userId: offer.transporterUserId,
            type: "transport_offer_declined",
            title: "Your price was declined",
            message: `${routeText(request)}: the client did not choose your price.`,
            link: link(request),
            data: { requestId },
        })
    );
}

const JOB_MESSAGES = {
    onTheWay: ["The transporter is on his way", "He is coming to the pickup place."],
    loading: ["Loading", "The transporter is loading your things."],
    onTheRoad: ["On the road", "Your things are on their way."],
    delivered: ["Delivered", "Your things arrived. Rate your transporter."],
};

/** The transporter moved the job on: the client. */
export function notifyJobStatus({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId, request.transporterUserId], { type: "job:status", requestId, jobStatus: request.jobStatus });
    const [title, message] = JOB_MESSAGES[request.jobStatus] || [];
    if (!title) return Promise.resolve();
    return quietly(notify(io, { userId: request.clientId, type: "transport_job_status", title, message, link: link(request), data: { requestId, jobStatus: request.jobStatus } }));
}

/** Cancelled by one side: the other side (and the transporters with a pending price). */
export function notifyCancelled({ io, request, by, pendingUserIds = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    const other = by === "client" ? request.transporterUserId : request.clientId;
    emitUpdate(io, [request.clientId, request.transporterUserId, ...pendingUserIds], { type: "request:cancelled", requestId });
    if (!other) return Promise.resolve();
    return quietly(
        notify(io, {
            userId: other,
            type: "transport_cancelled",
            title: by === "client" ? "The client cancelled the transport" : "The transporter cancelled",
            message: `${routeText(request)}.${by === "transporter" ? " Post your request again to find another transporter." : ""}`,
            link: link(request),
            data: { requestId },
        })
    );
}

/** No transporter chosen in time: the client. */
export function notifyExpired({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "request:expired", requestId });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "transport_expired",
            title: "Your transport request closed",
            message: `${routeText(request)}: no price was accepted in time. You can post it again.`,
            link: link(request),
            data: { requestId },
        })
    );
}

/** A booked move is soon: both. */
export function notifyReminder({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    const message = `${whenText(request.scheduledAt)}: ${routeText(request)}.`;
    return Promise.all(
        [request.clientId, request.transporterUserId].filter(Boolean).map((userId) =>
            quietly(notify(io, { userId, type: "transport_reminder", title: "Your transport is soon", message, link: link(request), data: { requestId } }))
        )
    );
}

/** A chat message: the other person (live + notification). */
export function notifyMessage({ io, request, message, toUserId, fromName = "" }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [toUserId], { type: "chat:message", requestId, transporterId: String(message.transporterId), messageId: String(message._id) });
    return quietly(
        notify(io, {
            userId: toUserId,
            type: "transport_message",
            title: fromName || "New message",
            message: String(message.text).slice(0, 120),
            link: link(request),
            data: { requestId, transporterId: String(message.transporterId) },
        })
    );
}
