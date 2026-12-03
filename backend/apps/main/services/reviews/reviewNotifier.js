// backend/apps/main/services/reviews/reviewNotifier.js
// Notifications of the shared reviews and deals. A failed notification never
// breaks the action that caused it.

import { createAndEmitNotification } from "../NotificationService.js";

const quietly = (promise) => Promise.resolve(promise).catch((error) => console.error("[Reviews] Notify error:", error?.message || error));
const stars = (rating) => `${"★".repeat(rating)}${"☆".repeat(5 - rating)}`;

export function notifyNewReview({ io, review, reviewerName = "", path = "" }, { notify = createAndEmitNotification } = {}) {
    return quietly(
        notify(io, {
            userId: review.reviewedUser,
            type: "review_new",
            title: review.kind === "profile" ? "New review on your profile" : review.role === "client" ? "You were rated as a client" : "New rating",
            message: `${reviewerName || "Someone"} rated you ${stars(review.rating)}${review.subject?.title ? ` for ${review.subject.title}` : ""}.${review.comment ? ` “${review.comment.slice(0, 120)}”` : ""}`,
            link: path ? `${path}?tab=mine` : "",
            data: { reviewId: String(review._id), service: review.service },
        })
    );
}

export function notifyReply({ io, review, name = "", path = "" }, { notify = createAndEmitNotification } = {}) {
    return quietly(
        notify(io, {
            userId: review.reviewer,
            type: "review_reply",
            title: "Your review got an answer",
            message: `${name || "The person you rated"} answered: “${String(review.reply?.text || "").slice(0, 140)}”`,
            link: path ? `${path}?tab=mine` : "",
            data: { reviewId: String(review._id), service: review.service },
        })
    );
}

const dealWord = (deal) => (deal.kind === "sale" ? "bought" : deal.kind === "job" ? "hired you for" : "rented");

/** A client says he rented / bought / hired: the provider confirms. */
export function notifyDealDeclared({ io, deal, clientName = "", path = "" }, { notify = createAndEmitNotification } = {}) {
    return quietly(
        notify(io, {
            userId: deal.providerId,
            type: "deal_declared",
            title: "Confirm a deal",
            message: `${clientName || "A client"} says he ${dealWord(deal)} “${deal.title || "your publication"}”. Confirm it so you can rate each other.`,
            link: path ? `${path}?tab=toReview` : "",
            data: { dealId: String(deal._id), service: deal.service },
        })
    );
}

/** Deal confirmed (by the provider, or at once for a finished job): both may rate. */
export function notifyDealConfirmed({ io, deal, path = "", to = [deal.clientId] }, { notify = createAndEmitNotification } = {}) {
    return Promise.all(
        to.map((userId) =>
            quietly(
                notify(io, {
                    userId,
                    type: "deal_confirmed",
                    title: "You can rate now",
                    message: `“${deal.title || "Your deal"}” is confirmed. Leave a rating: it helps everyone choose.`,
                    link: path ? `${path}?tab=toReview` : "",
                    data: { dealId: String(deal._id), service: deal.service },
                })
            )
        )
    );
}

export function notifyDealDeclined({ io, deal, path = "" }, { notify = createAndEmitNotification } = {}) {
    return quietly(
        notify(io, {
            userId: deal.clientId,
            type: "deal_declined",
            title: "Deal not confirmed",
            message: `The owner did not confirm “${deal.title || "your deal"}”. You can still write a review on his profile if you were in contact.`,
            link: path ? `${path}?tab=toReview` : "",
            data: { dealId: String(deal._id), service: deal.service },
        })
    );
}
