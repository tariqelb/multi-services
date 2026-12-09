// backend/apps/courier/services/deliveryNotifier.js
//
// Live updates and notifications of the Courier service.
//   socket "courier:update" { type, requestId, ... }  pages refresh at once
//   notifications (bell + list) for what a person must not miss.
// A failed notification never breaks the action that caused it.

import { createAndEmitNotification } from "../../main/services/NotificationService.js";

const quietly = (promise) => Promise.resolve(promise).catch((error) => console.error("[Courier] Notify error:", error?.message || error));

/** Live event to some users (no stored notification). */
export function emitUpdate(io, userIds = [], payload = {}) {
    if (!io) return;
    for (const id of new Set(userIds.filter(Boolean).map(String))) io.to(`user:${id}`).emit("courier:update", payload);
}

export const placeText = (place) => [place?.address, place?.city].filter(Boolean).join(", ");
export const whenText = (date) =>
    new Date(date).toLocaleString("en-GB", { timeZone: "Africa/Casablanca", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const link = (request) => `/delivery-man/requests/${request._id}`;
const routeText = (request) => `${placeText(request.pickup)} → ${placeText(request.destination)}`;

/** New request: the matching couriers who keep request alerts on. */
export function notifyNewRequest({ io, request, couriers = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, couriers.map((item) => item.userId), { type: "request:new", requestId, kind: request.kind, when: request.when });
    return Promise.all(
        couriers.map((item) =>
            quietly(
                notify(io, {
                    userId: item.userId,
                    type: "delivery_request",
                    title: request.directCourierId ? "A client asks you for a delivery" : request.errand?.buy ? "New “buy for me” errand" : request.urgent ? "Urgent delivery" : "New delivery request",
                    message: `${routeText(request)}.${request.when === "scheduled" && request.scheduledAt ? ` At ${whenText(request.scheduledAt)}.` : ""}${request.weightKg ? ` About ${request.weightKg} kg.` : ""}${request.cashToCollect ? ` Cash to collect: ${request.cashToCollect} MAD.` : ""} Send your price.`,
                    link: link(request),
                    data: { requestId, kind: request.kind },
                })
            )
        )
    );
}

/** A courier sent (or changed) his price: the client. */
export function notifyNewOffer({ io, request, offer, name = "" }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "offer:new", requestId, offerId: String(offer._id) });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "delivery_offer",
            title: "New price for your delivery",
            message: `${name || "A delivery man"} offers ${offer.price} MAD${offer.availableAt ? `, on ${whenText(offer.availableAt)}` : ""}.`,
            link: link(request),
            data: { requestId, offerId: String(offer._id) },
        })
    );
}

/** The client accepted an offer: the chosen courier (+ live update to the others). */
export function notifyOfferAccepted({ io, request, offer, others = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.courierUserId, request.clientId, ...others], { type: "offer:accepted", requestId });
    return quietly(
        notify(io, {
            userId: offer.courierUserId,
            type: "delivery_offer_accepted",
            title: "Your price was accepted",
            message: `${routeText(request)} for ${offer.price} MAD. Call the client to agree on the details.`,
            link: link(request),
            data: { requestId },
        })
    );
}

/** The client declined an offer: that courier. */
export function notifyOfferDeclined({ io, request, offer }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [offer.courierUserId], { type: "offer:declined", requestId });
    return quietly(
        notify(io, {
            userId: offer.courierUserId,
            type: "delivery_offer_declined",
            title: "Your price was declined",
            message: `${routeText(request)}: the client did not choose your price.`,
            link: link(request),
            data: { requestId },
        })
    );
}

const JOB_MESSAGES = {
    toPickup: ["The delivery man is on his way", "He is going to the pickup place."],
    pickedUp: ["Picked up", "The delivery man has your parcel."],
    onTheWay: ["On the way", "Your delivery is on its way: give the code to the recipient."],
    delivered: ["Delivered", "Your delivery arrived. Rate your delivery man."],
};

/** The courier moved the job on: the client. */
export function notifyJobStatus({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId, request.courierUserId], { type: "job:status", requestId, jobStatus: request.jobStatus });
    const [title, message] = JOB_MESSAGES[request.jobStatus] || [];
    if (!title) return Promise.resolve();
    return quietly(notify(io, { userId: request.clientId, type: "delivery_job_status", title, message, link: link(request), data: { requestId, jobStatus: request.jobStatus } }));
}

/** Cancelled by one side: the other side (and the couriers with a pending price). */
export function notifyCancelled({ io, request, by, pendingUserIds = [] }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    const other = by === "client" ? request.courierUserId : request.clientId;
    emitUpdate(io, [request.clientId, request.courierUserId, ...pendingUserIds], { type: "request:cancelled", requestId });
    if (!other) return Promise.resolve();
    return quietly(
        notify(io, {
            userId: other,
            type: "delivery_cancelled",
            title: by === "client" ? "The client cancelled the delivery" : "The delivery man cancelled",
            message: `${routeText(request)}.${by === "delivery man" ? " Post your request again to find another delivery man." : ""}`,
            link: link(request),
            data: { requestId },
        })
    );
}

/** No courier chosen in time: the client. */
export function notifyExpired({ io, request }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [request.clientId], { type: "request:expired", requestId });
    return quietly(
        notify(io, {
            userId: request.clientId,
            type: "delivery_expired",
            title: "Your delivery request closed",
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
        [request.clientId, request.courierUserId].filter(Boolean).map((userId) =>
            quietly(notify(io, { userId, type: "delivery_reminder", title: "Your delivery is soon", message, link: link(request), data: { requestId } }))
        )
    );
}

/** A chat message: the other person (live + notification). */
export function notifyMessage({ io, request, message, toUserId, fromName = "" }, { notify = createAndEmitNotification } = {}) {
    const requestId = String(request._id);
    emitUpdate(io, [toUserId], { type: "chat:message", requestId, courierId: String(message.courierId), messageId: String(message._id) });
    return quietly(
        notify(io, {
            userId: toUserId,
            type: "delivery_message",
            title: fromName || "New message",
            message: String(message.text).slice(0, 120),
            link: link(request),
            data: { requestId, courierId: String(message.courierId) },
        })
    );
}
