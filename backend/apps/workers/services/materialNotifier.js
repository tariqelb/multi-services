// backend/apps/workers/services/materialNotifier.js
//
// Material market notifications (in-app):
//   - new buy / rent request          -> the seller  (opens the listing on that request)
//   - request accepted / declined     -> the buyer   (accepted: contact on the listing)
//   - request cancelled by the buyer  -> the seller
//   - listing sold / deleted          -> buyers still waiting
// Suspended accounts and accounts being deleted get nothing.

import User from "../../main/models/User.js";
import WorkerMaterialRequest from "../models/WorkerMaterialRequest.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import WorkerMaterialOffer from "../models/WorkerMaterialOffer.js";
import { MAX_WANTED_NOTIFIED, OTHER_CATEGORY } from "../utils/materialOptions.js";
import { escapeRegex } from "../utils/workerValidation.js";
import { createAndEmitNotification } from "../../main/services/NotificationService.js";

export const materialPath = (id, requestId) => `/daily-worker/materials/${id}${requestId ? `?request=${requestId}` : ""}`;
export const wantedPath = (id, offerId) => `/daily-worker/materials/wanted/${id}${offerId ? `?offer=${offerId}` : ""}`;

const TEXTS = {
    en: {
        requestBuy: "{{name}} wants to buy your material",
        requestRent: "{{name}} wants to rent your material",
        requestMessage: "\"{{title}}\": open the listing to accept or decline.",
        accepted: "Your request was accepted",
        acceptedMessage: "{{name}} accepted your request for \"{{title}}\". Their contact details are on the listing.",
        declined: "Your request was declined",
        declinedMessage: "{{name}} declined your request for \"{{title}}\".",
        cancelled: "A request was cancelled",
        cancelledMessage: "{{name}} cancelled their request for \"{{title}}\".",
        unavailable: "Material no longer available",
        unavailableMessage: "\"{{title}}\" is no longer available.",
        wantedMatch: "Someone is looking for material you have",
        wantedMatchMessage: "\"{{title}}\" in {{city}}: send an offer if you have it.",
        offer: "{{name}} sent you an offer",
        offerMessage: "For \"{{title}}\": open your ad to accept or decline.",
        offerAccepted: "Your offer was accepted",
        offerAcceptedMessage: "{{name}} accepted your offer for \"{{title}}\". Their contact details are on the ad.",
        offerDeclined: "Your offer was declined",
        offerDeclinedMessage: "{{name}} declined your offer for \"{{title}}\".",
        offerCancelled: "An offer was cancelled",
        offerCancelledMessage: "{{name}} cancelled their offer for \"{{title}}\".",
        wantedClosed: "Ad closed",
        wantedClosedMessage: "\"{{title}}\" is no longer looking for offers. Thank you.",
        review: "{{name}} left you a review",
        reviewMessage: "{{stars}}/5: open your worker profile to read it.",
    },
    fr: {
        requestBuy: "{{name}} veut acheter votre matériel",
        requestRent: "{{name}} veut louer votre matériel",
        requestMessage: "« {{title}} » : ouvrez l'annonce pour accepter ou refuser.",
        accepted: "Votre demande est acceptée",
        acceptedMessage: "{{name}} a accepté votre demande pour « {{title}} ». Ses coordonnées sont sur l'annonce.",
        declined: "Votre demande est refusée",
        declinedMessage: "{{name}} a refusé votre demande pour « {{title}} ».",
        cancelled: "Une demande a été annulée",
        cancelledMessage: "{{name}} a annulé sa demande pour « {{title}} ».",
        unavailable: "Matériel plus disponible",
        unavailableMessage: "« {{title}} » n'est plus disponible.",
        wantedMatch: "Quelqu'un cherche du matériel que vous avez",
        wantedMatchMessage: "« {{title}} » à {{city}} : envoyez une offre si vous l'avez.",
        offer: "{{name}} vous a envoyé une offre",
        offerMessage: "Pour « {{title}} » : ouvrez votre annonce pour accepter ou refuser.",
        offerAccepted: "Votre offre est acceptée",
        offerAcceptedMessage: "{{name}} a accepté votre offre pour « {{title}} ». Ses coordonnées sont sur l'annonce.",
        offerDeclined: "Votre offre est refusée",
        offerDeclinedMessage: "{{name}} a refusé votre offre pour « {{title}} ».",
        offerCancelled: "Une offre a été annulée",
        offerCancelledMessage: "{{name}} a annulé son offre pour « {{title}} ».",
        wantedClosed: "Annonce fermée",
        wantedClosedMessage: "« {{title}} » ne cherche plus d'offres. Merci.",
        review: "{{name}} vous a laissé un avis",
        reviewMessage: "{{stars}}/5 : ouvrez votre profil d'artisan pour le lire.",
    },
    ar: {
        requestBuy: "{{name}} يريد شراء معدّاتك",
        requestRent: "{{name}} يريد كراء معدّاتك",
        requestMessage: "«{{title}}»: افتح الإعلان للقبول أو الرفض.",
        accepted: "تم قبول طلبك",
        acceptedMessage: "قبل {{name}} طلبك بخصوص «{{title}}». معلومات الاتصال موجودة في الإعلان.",
        declined: "تم رفض طلبك",
        declinedMessage: "رفض {{name}} طلبك بخصوص «{{title}}».",
        cancelled: "تم إلغاء طلب",
        cancelledMessage: "ألغى {{name}} طلبه بخصوص «{{title}}».",
        unavailable: "المعدّات لم تعد متاحة",
        unavailableMessage: "«{{title}}» لم يعد متاحًا.",
        wantedMatch: "شخص يبحث عن معدّات لديك",
        wantedMatchMessage: "«{{title}}» في {{city}}: أرسل عرضًا إذا كانت لديك.",
        offer: "أرسل لك {{name}} عرضًا",
        offerMessage: "بخصوص «{{title}}»: افتح إعلانك للقبول أو الرفض.",
        offerAccepted: "تم قبول عرضك",
        offerAcceptedMessage: "قبل {{name}} عرضك بخصوص «{{title}}». معلومات الاتصال في الإعلان.",
        offerDeclined: "تم رفض عرضك",
        offerDeclinedMessage: "رفض {{name}} عرضك بخصوص «{{title}}».",
        offerCancelled: "تم إلغاء عرض",
        offerCancelledMessage: "ألغى {{name}} عرضه بخصوص «{{title}}».",
        wantedClosed: "تم إغلاق الإعلان",
        wantedClosedMessage: "«{{title}}» لم يعد يبحث عن عروض. شكرًا.",
        review: "ترك لك {{name}} تقييمًا",
        reviewMessage: "{{stars}}/5: افتح ملفك كحرفي لقراءته.",
    },
};

const lang = (language) => (TEXTS[String(language || "").slice(0, 2)] ? String(language).slice(0, 2) : "en");
export const materialText = (language, key, values = {}) =>
    Object.entries(values).reduce((result, [name, value]) => result.replaceAll(`{{${name}}}`, String(value)), TEXTS[lang(language)][key]);

const USER_FIELDS = "firstName lastName language accountStatus scheduledDeletionAt";
const usable = (user) => user && user.accountStatus !== "suspended" && !user.scheduledDeletionAt;
const nameOf = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "—";

async function send({ to, from, type, titleKey, messageKey, material, link, data, values: extra = {} }, deps = {}) {
    const { UserModel = User, notify = createAndEmitNotification, io } = deps;
    const [recipient, sender] = await Promise.all([
        UserModel.findById(to).select(USER_FIELDS).lean(),
        from ? UserModel.findById(from).select(USER_FIELDS).lean() : null,
    ]);
    if (!usable(recipient)) return false;
    const values = { name: nameOf(sender), title: material?.title || "", ...extra };
    await notify(io, {
        userId: recipient._id,
        type,
        title: materialText(recipient.language, titleKey, values).slice(0, 120),
        message: materialText(recipient.language, messageKey, values),
        link,
        data: { ...(material?._id ? { materialId: String(material._id) } : {}), ...data },
    });
    return true;
}

/** New request -> seller. */
export const notifyNewMaterialRequest = ({ material, request, io }, deps = {}) =>
    send(
        {
            to: material.userId,
            from: request.requesterId,
            type: "worker_material_request",
            titleKey: request.kind === "rent" ? "requestRent" : "requestBuy",
            messageKey: "requestMessage",
            material,
            link: materialPath(material._id, request._id),
            data: { requestId: String(request._id) },
        },
        { ...deps, io }
    );

/** Accepted / declined -> buyer. */
export const notifyMaterialAnswer = ({ material, request, accepted, io }, deps = {}) =>
    send(
        {
            to: request.requesterId,
            from: material.userId,
            type: accepted ? "worker_material_accepted" : "worker_material_declined",
            titleKey: accepted ? "accepted" : "declined",
            messageKey: accepted ? "acceptedMessage" : "declinedMessage",
            material,
            link: materialPath(material._id),
            data: { requestId: String(request._id) },
        },
        { ...deps, io }
    );

/** Buyer cancelled -> seller. */
export const notifyMaterialCancelled = ({ material, request, io }, deps = {}) =>
    send(
        {
            to: material.userId,
            from: request.requesterId,
            type: "worker_material_cancelled",
            titleKey: "cancelled",
            messageKey: "cancelledMessage",
            material,
            link: materialPath(material._id, request._id),
            data: { requestId: String(request._id) },
        },
        { ...deps, io }
    );

/** Sold or deleted: buyers still waiting are told (their requests become cancelled). */
export async function notifyMaterialUnavailable({ material, io, deleted = false }, deps = {}) {
    const { RequestModel = WorkerMaterialRequest } = deps;
    const waiting = await RequestModel.find({ materialId: material._id, status: "pending" }).select("requesterId").lean();
    if (!waiting.length) return 0;
    if (!deleted) await RequestModel.updateMany({ materialId: material._id, status: "pending" }, { $set: { status: "cancelled", answeredAt: new Date() } });
    const results = await Promise.allSettled(
        waiting.map((request) =>
            send(
                {
                    to: request.requesterId,
                    type: "worker_material_unavailable",
                    titleKey: "unavailable",
                    messageKey: "unavailableMessage",
                    material,
                    link: deleted ? "/daily-worker/materials" : materialPath(material._id),
                    data: {},
                },
                { ...deps, io }
            )
        )
    );
    return results.filter((result) => result.status === "fulfilled" && result.value).length;
}

/* --------------------------------------------------
   Wanted ads
-------------------------------------------------- */

/** Owners of a matching listing: same category (and, for "other", same words), same city, available. */
export function wantedMatchFilter(wanted) {
    const filter = {
        status: "available",
        userId: { $ne: wanted.userId },
        category: wanted.category,
        city: { $regex: `^${escapeRegex(String(wanted.city || "").trim())}$`, $options: "i" },
    };
    if (wanted.kind === "buy") filter["forSale.enabled"] = true;
    if (wanted.kind === "rent") filter["forRent.enabled"] = true;
    if (wanted.category === OTHER_CATEGORY) {
        const words = String(wanted.customCategory || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .split(/\s+/)
            .filter((word) => word.length > 2)
            .slice(0, 4);
        if (!words.length) return null;
        filter.$or = words.map((word) => ({ searchText: { $regex: escapeRegex(word) } }));
    }
    return filter;
}

/** New wanted ad: tell owners of matching material (in-app). Returns how many. */
export async function notifyWantedMatches({ wanted, io }, deps = {}) {
    const { MaterialModel = WorkerMaterial } = deps;
    const filter = wantedMatchFilter(wanted);
    if (!filter) return 0;
    const owners = (await MaterialModel.distinct("userId", filter)).slice(0, MAX_WANTED_NOTIFIED);
    const results = await Promise.allSettled(
        owners.map((owner) =>
            send(
                {
                    to: owner,
                    type: "worker_material_wanted",
                    titleKey: "wantedMatch",
                    messageKey: "wantedMatchMessage",
                    material: wanted,
                    link: wantedPath(wanted._id),
                    data: { wantedId: String(wanted._id) },
                    values: { city: wanted.city },
                },
                { ...deps, io }
            )
        )
    );
    return results.filter((result) => result.status === "fulfilled" && result.value).length;
}

/** New offer -> poster. */
export const notifyNewOffer = ({ wanted, offer, io }, deps = {}) =>
    send(
        { to: wanted.userId, from: offer.sellerId, type: "worker_material_offer", titleKey: "offer", messageKey: "offerMessage", material: wanted, link: wantedPath(wanted._id, offer._id), data: { wantedId: String(wanted._id), offerId: String(offer._id) } },
        { ...deps, io }
    );

/** Accepted / declined -> seller. */
export const notifyOfferAnswer = ({ wanted, offer, accepted, io }, deps = {}) =>
    send(
        {
            to: offer.sellerId,
            from: wanted.userId,
            type: accepted ? "worker_material_offer_accepted" : "worker_material_offer_declined",
            titleKey: accepted ? "offerAccepted" : "offerDeclined",
            messageKey: accepted ? "offerAcceptedMessage" : "offerDeclinedMessage",
            material: wanted,
            link: wantedPath(wanted._id),
            data: { wantedId: String(wanted._id), offerId: String(offer._id) },
        },
        { ...deps, io }
    );

/** Seller cancelled -> poster. */
export const notifyOfferCancelled = ({ wanted, offer, io }, deps = {}) =>
    send(
        { to: wanted.userId, from: offer.sellerId, type: "worker_material_offer_cancelled", titleKey: "offerCancelled", messageKey: "offerCancelledMessage", material: wanted, link: wantedPath(wanted._id, offer._id), data: { wantedId: String(wanted._id) } },
        { ...deps, io }
    );

/** Found / closed / deleted: sellers still waiting are told (their offers become cancelled). */
export async function notifyWantedClosed({ wanted, io, deleted = false }, deps = {}) {
    const { OfferModel = WorkerMaterialOffer } = deps;
    const waiting = await OfferModel.find({ wantedId: wanted._id, status: "pending" }).select("sellerId").lean();
    if (!waiting.length) return 0;
    if (!deleted) await OfferModel.updateMany({ wantedId: wanted._id, status: "pending" }, { $set: { status: "cancelled", answeredAt: new Date() } });
    const results = await Promise.allSettled(
        waiting.map((offer) =>
            send(
                { to: offer.sellerId, type: "worker_material_wanted_closed", titleKey: "wantedClosed", messageKey: "wantedClosedMessage", material: wanted, link: deleted ? "/daily-worker/materials/wanted" : wantedPath(wanted._id), data: {} },
                { ...deps, io }
            )
        )
    );
    return results.filter((result) => result.status === "fulfilled" && result.value).length;
}

/** New review -> the worker (link to his profile page). */
export const notifyWorkerReview = ({ workerUserId, reviewerId, rating, profileId, io }, deps = {}) =>
    send(
        {
            to: workerUserId,
            from: reviewerId,
            type: "worker_review",
            titleKey: "review",
            messageKey: "reviewMessage",
            material: null,
            // The worker reads it in "My publications" › Reviews.
            link: "/daily-worker/publications?tab=reviews",
            data: profileId ? { profileId } : {},
            values: { stars: rating },
        },
        { ...deps, io }
    );
