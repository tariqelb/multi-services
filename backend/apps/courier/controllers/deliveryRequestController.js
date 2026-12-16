// backend/apps/courier/controllers/deliveryRequestController.js
//
// Delivery requests, offers and jobs.
//   POST   /api/courier/requests                       client: post a request (?courier -> body.courierId)
//   GET    /api/courier/requests/mine                  client: my requests (open, current, done)
//   GET    /api/courier/requests/board                 courier: open requests I can answer
//   GET    /api/courier/jobs                           courier: my jobs (?tab=current|history)
//   GET    /api/courier/requests/:id                   client / courier view
//   POST   /api/courier/requests/:id/repost            client: post a closed request again
//   POST   /api/courier/requests/:id/cancel            { reason }  client (open / accepted) or chosen courier
//   PUT    /api/courier/requests/:id/offer             courier: send / change my price { price, availableAt, message }
//   DELETE /api/courier/requests/:id/offer             courier: withdraw my price
//   POST   /api/courier/requests/:id/offers/:offerId/accept    client
//   POST   /api/courier/requests/:id/offers/:offerId/decline   client
//   PATCH  /api/courier/requests/:id/status            chosen delivery man: toPickup, pickedUp, onTheWay, delivered { code }
//   POST   /api/courier/requests/:id/received          client: "I received it" (closes it without the code)
//   POST   /api/courier/requests/:id/proof             chosen delivery man: photo at pickup / delivery (multipart "image", step)
//   POST   /api/courier/requests/:id/review            { rating, comment } after the delivery, both ways
//
// Who receives a request: active delivery men (not the client) of the pickup
// city (or going to the nearby town), who carry the weight, deliver this kind
// of things, advance the money of a "buy for me" and collect cash on delivery
// when asked. Phone numbers are only shown after the client accepted a price.
// The delivery code is only shown to the client.


import CourierProfile from "../models/CourierProfile.js";
import { buildReviewInput, saveDealReview } from "../../main/services/reviews/reviewCore.js";
import { notifyNewReview } from "../../main/services/reviews/reviewNotifier.js";
import { deliveryTarget } from "../services/reviewAdapter.js";
import DeliveryOffer from "../models/DeliveryOffer.js";
import DeliveryRequest from "../models/DeliveryRequest.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { isPublisherSuspended } from "../../main/services/accountStatus.js";
import { areaCondition, sameArea } from "../../main/utils/places.js";
import { JOB_NEXT, LIMITS } from "../utils/deliveryOptions.js";
import { buildOffer, buildDeliveryRequest, cancelReason, newDeliveryCode, requestExpiry } from "../utils/deliveryValidation.js";
import { isAvailable, isId, ratingsFor, sameUser, toCourierView } from "./courierProfileController.js";
import {
    emitUpdate,
    notifyCancelled,
    notifyJobStatus,
    notifyNewOffer,
    notifyNewRequest,
    notifyOfferAccepted,
    notifyOfferDeclined,
} from "../services/deliveryNotifier.js";
import { sendExternalDeliveryAlerts } from "../services/deliveryExternalAlerts.js";
import { suggestDeliveryPrice } from "../services/deliveryPricing.js";

const notFound = (res) => res.status(404).json({ success: false, message: "Request not found." });
const MAX_CODE_TRIES = 5;
export const proofImages = createImageUpload({ folder: "multi-services/delivery-proofs", field: "image", maxFiles: 1 });
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const ioOf = (req) => req.app?.get?.("io");
export const ACTIVE_JOB = ["accepted", "toPickup", "pickedUp", "onTheWay"];

/** "open" turns "expired" once its time passed (before the job runs). */
export const effectiveStatus = (request, now = new Date()) =>
    request.status === "open" && new Date(request.expiresAt).getTime() <= now.getTime() ? "expired" : request.status;
const isWaiting = (request, now) => effectiveStatus(request, now) === "open";

/* --------------------------------------------------
   Matching (pure, tested)
-------------------------------------------------- */

/** MongoDB filter of the couriers who receive a request. */
export function couriersForRequestFilter(request) {
    const base = { status: "active", userId: { $ne: request.clientId } };
    if (request.directCourierId) return { ...base, _id: request.directCourierId };
    const filter = { ...base };
    if (request.kind === "intercity") {
        filter.serviceArea = { $in: ["nearby", "both"] };
        filter.$or = [
            { baseCity: areaCondition(request.pickup.city), $or: [{ intercityCities: areaCondition(request.destination.city) }, { intercityCities: { $size: 0 } }] },
            { baseCity: areaCondition(request.destination.city), $or: [{ intercityCities: areaCondition(request.pickup.city) }, { intercityCities: { $size: 0 } }] },
        ];
    } else {
        filter.serviceArea = { $in: ["city", "both"] };
        filter.baseCity = areaCondition(request.pickup.city);
    }
    if (request.weightKg) filter["vehicle.capacityKg"] = { $gte: request.weightKg };
    if (request.vehicleType) filter["vehicle.type"] = request.vehicleType;
    if (request.category && request.category !== "other") filter.services = { $in: [request.category, "other"] };
    if (request.errand?.buy) {
        filter.extras = "buyForMe";
        filter.maxAdvance = { $gte: request.errand.amount || 1 };
    }
    if (request.cashToCollect) filter.extras = filter.extras ? { $all: ["buyForMe", "cashOnDelivery"] } : "cashOnDelivery";
    return filter;
}

const coversCity = (profile, city) => !(profile.intercityCities || []).length || (profile.intercityCities || []).some((item) => sameArea(item, city));

/** Can this courier answer this request? (same rules as the filter above) */
export function courierCanAnswer(profile, request) {
    if (!profile || profile.status !== "active" || sameUser(profile.userId, request.clientId)) return false;
    if (request.directCourierId) return String(request.directCourierId) === String(profile._id);
    if (request.kind === "intercity") {
        if (!["nearby", "both"].includes(profile.serviceArea)) return false;
        const fromHere = sameArea(profile.baseCity, request.pickup.city) && coversCity(profile, request.destination.city);
        const fromThere = sameArea(profile.baseCity, request.destination.city) && coversCity(profile, request.pickup.city);
        if (!fromHere && !fromThere) return false;
    } else if (!["city", "both"].includes(profile.serviceArea) || !sameArea(profile.baseCity, request.pickup.city)) return false;
    if (request.weightKg && (profile.vehicle?.capacityKg || 0) < request.weightKg) return false;
    if (request.vehicleType && profile.vehicle?.type !== request.vehicleType) return false;
    if (request.category && request.category !== "other" && !(profile.services || []).some((service) => service === request.category || service === "other")) return false;
    if (request.errand?.buy && (!(profile.extras || []).includes("buyForMe") || (profile.maxAdvance || 0) < (request.errand.amount || 1))) return false;
    if (request.cashToCollect && !(profile.extras || []).includes("cashOnDelivery")) return false;
    return true;
}

/** Open requests a courier can answer (board). */
export function requestsForCourierFilter(profile, now = new Date()) {
    const city = areaCondition(profile.baseCity);
    const or = [{ directCourierId: profile._id }];
    const areas = [];
    if (["city", "both"].includes(profile.serviceArea)) areas.push({ kind: "city", "pickup.city": city });
    if (["nearby", "both"].includes(profile.serviceArea)) {
        const covered = (profile.intercityCities || []).length ? { $in: (profile.intercityCities || []).flatMap((item) => areaCondition(item).$in) } : null;
        areas.push({ kind: "intercity", "pickup.city": city, ...(covered ? { "destination.city": covered } : {}) });
        areas.push({ kind: "intercity", "destination.city": city, ...(covered ? { "pickup.city": covered } : {}) });
    }
    const capacity = profile.vehicle?.capacityKg || 0;
    const services = profile.services || [];
    const extras = profile.extras || [];
    for (const area of areas) {
        or.push({
            ...area,
            directCourierId: null,
            $and: [
                { $or: [{ weightKg: null }, { weightKg: { $lte: capacity } }] },
                { $or: [{ vehicleType: "" }, { vehicleType: profile.vehicle?.type || "" }] },
                ...(services.includes("other") ? [] : [{ category: { $in: [...services, "other"] } }]),
                extras.includes("buyForMe") ? { $or: [{ "errand.buy": { $ne: true } }, { "errand.amount": { $lte: profile.maxAdvance || 0 } }] } : { "errand.buy": { $ne: true } },
                ...(extras.includes("cashOnDelivery") ? [] : [{ cashToCollect: null }]),
            ],
        });
    }
    return { status: "open", expiresAt: { $gt: now }, clientId: { $ne: profile.userId }, $or: or };
}

/* --------------------------------------------------
   Views
-------------------------------------------------- */

export function toOfferView(offer, { courier = null, rating = null, now = new Date() } = {}) {
    return {
        id: String(offer._id),
        price: offer.price,
        availableAt: offer.availableAt,
        message: offer.message || "",
        status: offer.status,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt,
        courier: courier ? toCourierView(courier.profile, { owner: courier.user, rating, now }) : null,
    };
}

const placeView = (place = {}) => ({
    city: place.city || "",
    address: place.address || "",
    lat: place.lat ?? null,
    lng: place.lng ?? null,
});
const contactView = (place = {}) => ({ contactName: place.contactName || "", contactPhone: place.contactPhone || "" });

export function toRequestView(request, { viewer = "client", now = new Date(), client = null, offers = null, myOffer = null, courier = null, contact = null, offersCount = null } = {}) {
    const mine = viewer === "client";
    const chosen = viewer === "chosen";
    return {
        id: String(request._id),
        role: viewer,
        isMine: mine,
        // Names and phones of the people at both places: only for the client and the chosen delivery man.
        pickup: { ...placeView(request.pickup), ...(mine || chosen ? contactView(request.pickup) : {}) },
        destination: { ...placeView(request.destination), ...(mine || chosen ? contactView(request.destination) : {}) },
        kind: request.kind,
        distanceKm: request.distanceKm ?? null,
        when: request.when,
        scheduledAt: request.scheduledAt,
        flexibleDate: Boolean(request.flexibleDate),
        category: request.category,
        description: request.description || "",
        weightKg: request.weightKg ?? null,
        loadSize: request.loadSize,
        urgent: Boolean(request.urgent),
        errand: request.errand?.buy ? { buy: true, shop: request.errand.shop || "", items: request.errand.items || "", amount: request.errand.amount ?? null } : { buy: false },
        cashToCollect: request.cashToCollect ?? null,
        estimate: request.estimate ?? null,
        // The code: the client gives it to the recipient (never to the delivery man).
        ...(mine ? { deliveryCode: request.deliveryCode || "" } : {}),
        proofs: mine || chosen ? { pickup: request.proofs?.pickup?.path || "", delivery: request.proofs?.delivery?.path || "" } : { pickup: "", delivery: "" },
        vehicleType: request.vehicleType || "",
        budget: request.budget ?? null,
        note: request.note || "",
        status: effectiveStatus(request, now),
        expiresAt: request.expiresAt,
        direct: Boolean(request.directCourierId),
        price: mine || chosen ? request.price ?? null : null,
        jobStatus: mine || chosen ? request.jobStatus || "" : "",
        statusTimes: request.statusTimes instanceof Map ? Object.fromEntries(request.statusTimes) : request.statusTimes || {},
        cancelledBy: request.cancelledBy || null,
        cancelReason: request.cancelReason || null,
        rated: mine ? Boolean(request.clientRated) : chosen ? Boolean(request.courierRated) : false,
        createdAt: request.createdAt,
        ...(offers ? { offers } : {}),
        ...(offersCount !== null ? { offersCount } : {}),
        ...(myOffer !== null ? { myOffer } : {}),
        ...(courier ? { courier } : {}),
        ...(client ? { client: { id: String(client._id), name: [client.firstName, client.lastName ? `${String(client.lastName).charAt(0)}.` : ""].filter(Boolean).join(" "), profileImage: client.profileImage || "", rating: client.rating || null } } : {}),
        contact,
    };
}

async function couriersById(ids) {
    const profiles = await CourierProfile.find({ _id: { $in: ids } }).lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage accountStatus").lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    return new Map(profiles.map((profile) => [String(profile._id), { profile, user: userOf.get(String(profile.userId)) || null }]));
}

/** Map(userId -> { average, count }) of the ratings received as a client. */
const clientRatings = (userIds) => ratingsFor(userIds, "client");

const contactOf = (owner) => {
    if (!owner) return null;
    const contact = contactFromOwner(owner);
    return { phone: contact.phone || "", whatsappNumber: contact.whatsappNumber || "" };
};

/* --------------------------------------------------
   Post a request
-------------------------------------------------- */

/** Send the request to the matching couriers (in-app alert for those who keep it on, WhatsApp). */
export async function dispatchRequest(request, io, now = new Date()) {
    const couriers = await CourierProfile.find(couriersForRequestFilter(request)).select("userId alerts available availableAt").limit(LIMITS.maxRecipients).lean();
    const ids = couriers.map((item) => item._id);
    await DeliveryRequest.updateOne({ _id: request._id }, { $set: { notifiedCouriers: ids } });
    // Alerts: those who keep request alerts on (available ones first, for "now" requests).
    const alerted = couriers
        .filter((item) => item.alerts?.requests !== false)
        .sort((a, b) => Number(isAvailable(b, now)) - Number(isAvailable(a, now)));
    notifyNewRequest({ io, request, couriers: alerted });
    sendExternalDeliveryAlerts(request, alerted, { now }).catch((error) => console.error("[Courier] External alerts:", error.message));
    return ids.length;
}

export async function createDeliveryRequest(req, res) {
    try {
        const now = new Date();
        const { data, errors } = buildDeliveryRequest(req.body || {}, now);
        if (Object.keys(errors).length) return badRequest(res, errors);

        let directCourierId = null;
        if (req.body?.courierId) {
            if (!isId(req.body.courierId)) return res.status(400).json({ success: false, message: "Invalid delivery man." });
            const direct = await CourierProfile.findById(req.body.courierId).select("userId status").lean();
            if (!direct || direct.status !== "active" || (await isPublisherSuspended(direct.userId))) return res.status(404).json({ success: false, message: "This delivery man is not available." });
            if (sameUser(direct.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own profile." });
            directCourierId = direct._id;
        }
        const open = await DeliveryRequest.countDocuments({ clientId: req.user.userId, status: "open", expiresAt: { $gt: now } });
        if (open >= 10) return res.status(429).json({ success: false, message: "You already have 10 open requests: close some first." });

        const request = await DeliveryRequest.create({ ...data, clientId: req.user.userId, directCourierId, deliveryCode: newDeliveryCode() });
        const reached = await dispatchRequest(request.toObject(), ioOf(req), now);
        return res.status(201).json({ success: true, requestId: String(request._id), reached });
    } catch (error) {
        console.error("[Courier] Create request error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your request." });
    }
}

export async function repostDeliveryRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const old = await DeliveryRequest.findById(req.params.id).lean();
        if (!old || !sameUser(old.clientId, req.user.userId)) return notFound(res);
        if (!["expired", "cancelled"].includes(effectiveStatus(old, now))) return res.status(400).json({ success: false, message: "This request is still open." });
        const body = { ...old, courierId: undefined };
        // A booked date in the past (or too close): "as soon as possible".
        if (old.when === "scheduled" && (!old.scheduledAt || new Date(old.scheduledAt).getTime() < now.getTime() + (LIMITS.scheduledCloseMinutes + 30) * 60000)) {
            body.when = "now";
            body.scheduledAt = null;
        }
        const { data, errors } = buildDeliveryRequest(body, now);
        if (Object.keys(errors).length) return badRequest(res, errors);
        const request = await DeliveryRequest.create({ ...data, expiresAt: requestExpiry(data, now), clientId: req.user.userId, deliveryCode: newDeliveryCode() });
        const reached = await dispatchRequest(request.toObject(), ioOf(req), now);
        return res.status(201).json({ success: true, requestId: String(request._id), reached });
    } catch (error) {
        console.error("[Courier] Repost error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your request again." });
    }
}

/* --------------------------------------------------
   Lists
-------------------------------------------------- */

export async function listMyDeliveryRequests(req, res) {
    try {
        const now = new Date();
        const requests = await DeliveryRequest.find({ clientId: req.user.userId }).sort({ createdAt: -1 }).limit(100).lean();
        const counts = await DeliveryOffer.aggregate([
            { $match: { requestId: { $in: requests.map((request) => request._id) }, status: "pending" } },
            { $group: { _id: "$requestId", count: { $sum: 1 }, min: { $min: "$price" } } },
        ]);
        const countOf = new Map(counts.map((row) => [String(row._id), row]));
        return res.status(200).json({
            success: true,
            requests: requests.map((request) => ({
                ...toRequestView(request, { viewer: "client", now, offersCount: countOf.get(String(request._id))?.count || 0 }),
                lowestOffer: countOf.get(String(request._id))?.min ?? null,
            })),
        });
    } catch (error) {
        console.error("[Courier] My requests error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your requests." });
    }
}

export async function listBoard(req, res) {
    try {
        const now = new Date();
        const profile = await CourierProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return res.status(200).json({ success: true, profile: null, requests: [] });
        const requests =
            profile.status === "active" ? await DeliveryRequest.find(requestsForCourierFilter(profile, now)).sort({ createdAt: -1 }).limit(100).lean() : [];
        const myOffers = await DeliveryOffer.find({ courierId: profile._id, requestId: { $in: requests.map((request) => request._id) } }).lean();
        const offerOf = new Map(myOffers.map((offer) => [String(offer.requestId), offer]));
        const users = await User.find({ _id: { $in: requests.map((request) => request.clientId) } }).select("firstName lastName profileImage").lean();
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        return res.status(200).json({
            success: true,
            profile: {
                id: String(profile._id),
                status: profile.status,
                available: isAvailable(profile, now),
                baseCity: profile.baseCity,
                serviceArea: profile.serviceArea,
                capacityKg: profile.vehicle?.capacityKg || 0,
                shareLocation: profile.shareLocation !== false,
                alerts: { requests: profile.alerts?.requests !== false, sound: profile.alerts?.sound !== false, whatsapp: Boolean(profile.alerts?.whatsapp) },
                // My prices (summary on the board, set in Settings).
                price: { from: profile.price?.from ?? null, perKm: profile.price?.perKm ?? null },
            },
            requests: requests
                .filter((request) => offerOf.get(String(request._id))?.status !== "declined")
                .map((request) => ({
                    ...toRequestView(request, { viewer: "courier", now, client: userOf.get(String(request.clientId)), myOffer: offerOf.has(String(request._id)) ? toOfferView(offerOf.get(String(request._id))) : null }),
                    // From my prices: pre-fills my price, I can change it.
                    suggestedPrice: suggestDeliveryPrice(profile.price, { ...request, now }),
                })),
        });
    } catch (error) {
        console.error("[Courier] Board error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the requests." });
    }
}

export async function listMyJobs(req, res) {
    try {
        const now = new Date();
        const history = req.query.tab === "history";
        const filter = history
            ? { courierUserId: req.user.userId, $or: [{ jobStatus: { $in: ["delivered", "cancelled"] } }, { status: "cancelled" }] }
            : { courierUserId: req.user.userId, status: "accepted", jobStatus: { $in: ACTIVE_JOB } };
        const jobs = await DeliveryRequest.find(filter).sort(history ? { updatedAt: -1 } : { scheduledAt: 1, createdAt: -1 }).limit(100).lean();
        const users = await User.find({ _id: { $in: jobs.map((job) => job.clientId) } }).select("firstName lastName profileImage").lean();
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        return res.status(200).json({ success: true, jobs: jobs.map((job) => toRequestView(job, { viewer: "chosen", now, client: userOf.get(String(job.clientId)) })) });
    } catch (error) {
        console.error("[Courier] Jobs error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your jobs." });
    }
}

/* --------------------------------------------------
   One request
-------------------------------------------------- */

export async function getDeliveryRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request) return notFound(res);
        const userId = req.user.userId;

        // The client: every offer, the chosen courier (+ phone while the job is on).
        if (sameUser(request.clientId, userId)) {
            const offers = await DeliveryOffer.find({ requestId: request._id, status: { $in: ["pending", "accepted", "declined"] } }).sort({ price: 1, createdAt: 1 }).lean();
            const ids = [...offers.map((offer) => offer.courierId), ...(request.courierId ? [request.courierId] : [])];
            const couriers = await couriersById(ids);
            const ratings = await ratingsFor([...couriers.values()].map((item) => item.profile.userId));
            let contact = null;
            let chosen = null;
            const picked = request.courierId ? couriers.get(String(request.courierId)) : null;
            if (picked) {
                chosen = { ...toCourierView(picked.profile, { owner: picked.user, now, rating: ratings.get(String(picked.profile.userId)) }), plate: picked.profile.vehicle?.plate || "" };
                if (request.status === "accepted" && ACTIVE_JOB.includes(request.jobStatus)) {
                    contact = contactOf(await User.findById(picked.profile.userId).select(OWNER_CONTACT_FIELDS).lean());
                }
            }
            return res.status(200).json({
                success: true,
                request: toRequestView(request, {
                    viewer: "client",
                    now,
                    offers: offers
                        .filter((offer) => couriers.has(String(offer.courierId)) && couriers.get(String(offer.courierId)).user?.accountStatus !== "suspended")
                        .map((offer) => {
                            const item = couriers.get(String(offer.courierId));
                            return toOfferView(offer, { courier: item, rating: ratings.get(String(item.profile.userId)), now });
                        }),
                    courier: chosen,
                    contact,
                }),
            });
        }

        // A courier.
        const profile = await CourierProfile.findOne({ userId }).lean();
        const isChosen = sameUser(request.courierUserId, userId);
        if (!profile || (!isChosen && !courierCanAnswer(profile, request))) return notFound(res);
        const client = await User.findById(request.clientId).select(OWNER_CONTACT_FIELDS).lean();
        const rating = client ? (await clientRatings([client._id])).get(String(client._id)) || null : null;
        if (isChosen) {
            const live = request.status === "accepted" && ACTIVE_JOB.includes(request.jobStatus);
            return res.status(200).json({ success: true, request: toRequestView(request, { viewer: "chosen", now, client: client && { ...client, rating }, contact: live ? contactOf(client) : null }) });
        }
        const myOffer = await DeliveryOffer.findOne({ requestId: request._id, courierId: profile._id }).lean();
        if (request.status !== "open" && !myOffer) return notFound(res);
        return res.status(200).json({
            success: true,
            request: {
                ...toRequestView(request, { viewer: "courier", now, client: client && { ...client, rating }, myOffer: myOffer ? toOfferView(myOffer) : null }),
                suggestedPrice: suggestDeliveryPrice(profile.price, { ...request, now }),
            },
        });
    } catch (error) {
        console.error("[Courier] Request details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this request." });
    }
}

/* --------------------------------------------------
   Offers
-------------------------------------------------- */

export async function sendOffer(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const [request, profile] = await Promise.all([DeliveryRequest.findById(req.params.id).lean(), CourierProfile.findOne({ userId: req.user.userId }).lean()]);
        if (!profile) return res.status(400).json({ success: false, code: "NO_PROFILE", message: "Publish your delivery man profile to send prices." });
        if (!request || !courierCanAnswer(profile, request)) return notFound(res);
        if (!isWaiting(request, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed." });
        const { data, errors } = buildOffer(req.body || {}, request, now);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const existing = await DeliveryOffer.findOne({ requestId: request._id, courierId: profile._id });
        if (existing && existing.status === "declined") return res.status(409).json({ success: false, code: "DECLINED", message: "The client declined your price." });
        const offer = existing || new DeliveryOffer({ requestId: request._id, courierId: profile._id, courierUserId: profile.userId });
        offer.set({ ...data, status: "pending" });
        await offer.save();
        notifyNewOffer({ io: ioOf(req), request, offer: offer.toObject(), name: profile.companyName || profile.firstName });
        return res.status(existing ? 200 : 201).json({ success: true, offer: toOfferView(offer.toObject()) });
    } catch (error) {
        console.error("[Courier] Offer error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your price." });
    }
}

export async function withdrawOffer(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const offer = await DeliveryOffer.findOneAndUpdate(
            { requestId: req.params.id, courierUserId: req.user.userId, status: "pending" },
            { $set: { status: "withdrawn", answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!offer) return res.status(404).json({ success: false, message: "No price to withdraw." });
        const request = await DeliveryRequest.findById(req.params.id).select("clientId").lean();
        if (request) emitUpdate(ioOf(req), [request.clientId], { type: "offer:withdrawn", requestId: String(req.params.id) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Courier] Withdraw error:", error);
        return res.status(500).json({ success: false, message: "Unable to withdraw your price." });
    }
}

export async function acceptOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return notFound(res);
        const now = new Date();
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.clientId, req.user.userId)) return notFound(res);
        if (!isWaiting(request, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed: post it again." });
        const offer = await DeliveryOffer.findOne({ _id: req.params.offerId, requestId: request._id, status: "pending" }).lean();
        if (!offer) return res.status(409).json({ success: false, code: "OFFER_GONE", message: "This price is no longer available." });
        if (await isPublisherSuspended(offer.courierUserId)) return res.status(409).json({ success: false, code: "OFFER_GONE", message: "This delivery man is no longer available." });

        // Only one accept wins (two clicks, two tabs).
        const accepted = await DeliveryRequest.findOneAndUpdate(
            { _id: request._id, status: "open" },
            {
                $set: {
                    status: "accepted",
                    offerId: offer._id,
                    courierId: offer.courierId,
                    courierUserId: offer.courierUserId,
                    price: offer.price,
                    jobStatus: "accepted",
                    "statusTimes.accepted": now,
                    // A move "as soon as possible" gets the date the courier offered.
                    ...(request.when === "now" && offer.availableAt ? { scheduledAt: offer.availableAt } : {}),
                },
            },
            { returnDocument: "after" }
        ).lean();
        if (!accepted) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed." });

        await DeliveryOffer.updateOne({ _id: offer._id }, { $set: { status: "accepted", answeredAt: now } });
        const others = await DeliveryOffer.find({ requestId: request._id, _id: { $ne: offer._id }, status: "pending" }).select("courierUserId").lean();
        await DeliveryOffer.updateMany({ requestId: request._id, _id: { $ne: offer._id }, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        notifyOfferAccepted({ io: ioOf(req), request: accepted, offer, others: others.map((other) => other.courierUserId) });
        return res.status(200).json({ success: true, requestId: String(accepted._id) });
    } catch (error) {
        console.error("[Courier] Accept error:", error);
        return res.status(500).json({ success: false, message: "Unable to accept this price." });
    }
}

export async function declineOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return notFound(res);
        const request = await DeliveryRequest.findById(req.params.id).select("clientId status pickup destination").lean();
        if (!request || !sameUser(request.clientId, req.user.userId)) return notFound(res);
        const offer = await DeliveryOffer.findOneAndUpdate(
            { _id: req.params.offerId, requestId: request._id, status: "pending" },
            { $set: { status: "declined", answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!offer) return res.status(404).json({ success: false, message: "This price is no longer available." });
        notifyOfferDeclined({ io: ioOf(req), request, offer });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Courier] Decline error:", error);
        return res.status(500).json({ success: false, message: "Unable to decline this price." });
    }
}

/* --------------------------------------------------
   Job progress, cancel, review
-------------------------------------------------- */

export async function setJobStatus(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const next = String(req.body?.status || "");
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.courierUserId, req.user.userId) || request.status !== "accepted") return notFound(res);
        if (!(JOB_NEXT[request.jobStatus] || []).includes(next)) return res.status(400).json({ success: false, message: "This step is not possible now." });
        const now = new Date();
        // Delivered: the recipient gives the 4-digit code (5 tries, then the client confirms himself).
        if (next === "delivered" && request.deliveryCode) {
            if ((request.codeTries || 0) >= MAX_CODE_TRIES) return res.status(429).json({ success: false, code: "CODE_LOCKED", message: "Too many wrong codes: the client confirms the delivery from his page." });
            if (String(req.body?.code || "").trim() !== request.deliveryCode) {
                await DeliveryRequest.updateOne({ _id: request._id }, { $inc: { codeTries: 1 } });
                return res.status(400).json({ success: false, code: "WRONG_CODE", message: "Wrong code. Ask the recipient for the 4-digit code.", triesLeft: Math.max(0, MAX_CODE_TRIES - (request.codeTries || 0) - 1) });
            }
        }
        const updated = await DeliveryRequest.findOneAndUpdate(
            { _id: request._id, jobStatus: request.jobStatus },
            { $set: { jobStatus: next, [`statusTimes.${next}`]: now } },
            { returnDocument: "after" }
        ).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The job changed, refresh the page." });
        if (next === "delivered") await CourierProfile.updateOne({ _id: request.courierId }, { $inc: { completedJobs: 1 } });
        notifyJobStatus({ io: ioOf(req), request: updated });
        return res.status(200).json({ success: true, jobStatus: next });
    } catch (error) {
        console.error("[Courier] Status error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the job." });
    }
}


/** POST /requests/:id/received — the client confirms he (or the recipient) got it. */
export async function confirmReceived(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.clientId, req.user.userId) || request.status !== "accepted") return notFound(res);
        if (!["pickedUp", "onTheWay"].includes(request.jobStatus)) return res.status(400).json({ success: false, message: "The delivery man has not picked it up yet." });
        const now = new Date();
        const updated = await DeliveryRequest.findOneAndUpdate(
            { _id: request._id, jobStatus: request.jobStatus },
            { $set: { jobStatus: "delivered", "statusTimes.delivered": now, confirmedByClient: true } },
            { returnDocument: "after" }
        ).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The delivery changed, refresh the page." });
        await CourierProfile.updateOne({ _id: request.courierId }, { $inc: { completedJobs: 1 } });
        notifyJobStatus({ io: ioOf(req), request: updated });
        return res.status(200).json({ success: true, jobStatus: "delivered" });
    } catch (error) {
        console.error("[Courier] Received error:", error);
        return res.status(500).json({ success: false, message: "Unable to confirm the delivery." });
    }
}

/** POST /requests/:id/proof — photo of the parcel at pickup or at delivery (chosen delivery man, while the job is on). */
export async function addProof(req, res) {
    let uploaded = [];
    try {
        if (!isId(req.params.id)) return notFound(res);
        const step = req.body?.step === "delivery" ? "delivery" : "pickup";
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.courierUserId, req.user.userId) || request.status !== "accepted") return notFound(res);
        if (!ACTIVE_JOB.includes(request.jobStatus) && !(step === "delivery" && request.jobStatus === "delivered")) return res.status(400).json({ success: false, message: "This delivery is closed." });
        if (!req.files?.length) return res.status(400).json({ success: false, message: "Add a photo." });
        uploaded = await proofImages.uploadImages(req.files.slice(0, 1));
        const old = request.proofs?.[step];
        await DeliveryRequest.updateOne({ _id: request._id }, { $set: { [`proofs.${step}`]: uploaded[0] } });
        uploaded = [];
        if (old?.filename) proofImages.deleteImages([old]).catch(() => {});
        emitUpdate(ioOf(req), [request.clientId, request.courierUserId], { type: "job:proof", requestId: String(request._id), step });
        return res.status(200).json({ success: true });
    } catch (error) {
        if (uploaded.length) await proofImages.deleteImages(uploaded).catch(() => {});
        console.error("[Courier] Proof error:", error);
        return res.status(500).json({ success: false, message: "Unable to save the photo." });
    }
}

export async function cancelDeliveryRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request) return notFound(res);
        const isClient = sameUser(request.clientId, req.user.userId);
        const isCourier = sameUser(request.courierUserId, req.user.userId);
        if (!isClient && !isCourier) return notFound(res);
        const status = effectiveStatus(request, now);
        // Once the things are loaded, the job goes to the end.
        const cancellable = status === "open" || (status === "accepted" && ["accepted", "onTheWay"].includes(request.jobStatus));
        if (!cancellable || (isCourier && status !== "accepted")) return res.status(400).json({ success: false, message: "This delivery cannot be cancelled now." });

        const by = isClient ? "client" : "courier";
        const update = { status: "cancelled", cancelledBy: by, cancelReason: cancelReason(req.body?.reason), "statusTimes.cancelled": now };
        if (status === "accepted") update.jobStatus = "cancelled";
        const updated = await DeliveryRequest.findOneAndUpdate({ _id: request._id, status: request.status, jobStatus: request.jobStatus }, { $set: update }, { returnDocument: "after" }).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The request changed, refresh the page." });
        const pending = await DeliveryOffer.find({ requestId: request._id, status: "pending" }).select("courierUserId").lean();
        await DeliveryOffer.updateMany({ requestId: request._id, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        notifyCancelled({ io: ioOf(req), request: updated, by, pendingUserIds: pending.map((offer) => offer.courierUserId) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Courier] Cancel error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel." });
    }
}

export async function reviewJob(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const request = await DeliveryRequest.findById(req.params.id).lean();
        if (!request || request.jobStatus !== "delivered") return res.status(400).json({ success: false, message: "You can rate after the delivery." });
        const target = deliveryTarget(request, req.user.userId);
        if (!target) return notFound(res);
        if (request[target.flag]) return res.status(409).json({ success: false, message: "You already rated this delivery." });
        const { data, errors } = buildReviewInput(req.body || {}, { service: "courier", kind: "deal", role: target.role });
        if (Object.keys(errors).length) return badRequest(res, errors);
        const review = await saveDealReview({ service: "courier", subject: { type: "delivery", id: request._id, title: target.title, link: target.link }, reviewer: req.user.userId, reviewedUser: target.reviewedUser, role: target.role, data });
        await DeliveryRequest.updateOne({ _id: request._id }, { $set: { [target.flag]: true } });
        notifyNewReview({ io: req.app?.get?.("io"), review, path: "/delivery-man/reviews" });
        return res.status(201).json({ success: true });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already rated this delivery." });
        console.error("[Courier] Review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your rating." });
    }
}

