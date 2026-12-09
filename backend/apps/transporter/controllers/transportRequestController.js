// backend/apps/transporter/controllers/transportRequestController.js
//
// Transport requests, offers and jobs.
//   POST   /api/transporter/requests                       client: post a request (?transporter -> body.transporterId)
//   GET    /api/transporter/requests/mine                  client: my requests (open, current, done)
//   GET    /api/transporter/requests/board                 transporter: open requests I can answer
//   GET    /api/transporter/jobs                           transporter: my jobs (?tab=current|history)
//   GET    /api/transporter/requests/:id                   client / transporter view
//   POST   /api/transporter/requests/:id/repost            client: post a closed request again
//   POST   /api/transporter/requests/:id/cancel            { reason }  client (open / accepted) or chosen transporter
//   PUT    /api/transporter/requests/:id/offer             transporter: send / change my price { price, availableAt, helpers, message }
//   DELETE /api/transporter/requests/:id/offer             transporter: withdraw my price
//   POST   /api/transporter/requests/:id/offers/:offerId/accept    client
//   POST   /api/transporter/requests/:id/offers/:offerId/decline   client
//   PATCH  /api/transporter/requests/:id/status            chosen transporter: onTheWay, loading, onTheRoad, delivered
//   POST   /api/transporter/requests/:id/review            { rating, comment } after the delivery, both ways
//
// Who receives a request: active transporters (not the client), working in
// the pickup city (inside the city), or going between the two cities (city to
// city), whose vehicle carries the weight, who move this kind of things.
// Phone numbers are only shown after the client accepted a price.


import TransporterProfile from "../models/TransporterProfile.js";
import { buildReviewInput, saveDealReview } from "../../main/services/reviews/reviewCore.js";
import { notifyNewReview } from "../../main/services/reviews/reviewNotifier.js";
import { transportTarget } from "../services/reviewAdapter.js";
import TransportOffer from "../models/TransportOffer.js";
import TransportRequest from "../models/TransportRequest.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { isPublisherSuspended } from "../../main/services/accountStatus.js";
import { areaCondition, sameArea } from "../../main/utils/places.js";
import { JOB_NEXT, LIMITS } from "../utils/transportOptions.js";
import { buildOffer, buildTransportRequest, cancelReason, requestExpiry } from "../utils/transportValidation.js";
import { isAvailable, isId, ratingsFor, sameUser, toTransporterView } from "./transporterProfileController.js";
import {
    emitUpdate,
    notifyCancelled,
    notifyJobStatus,
    notifyNewOffer,
    notifyNewRequest,
    notifyOfferAccepted,
    notifyOfferDeclined,
} from "../services/transportNotifier.js";
import { sendExternalTransportAlerts } from "../services/transportExternalAlerts.js";
import { releaseBooking } from "../services/tripService.js";

const notFound = (res) => res.status(404).json({ success: false, message: "Request not found." });
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const ioOf = (req) => req.app?.get?.("io");
const ACTIVE_JOB = ["accepted", "onTheWay", "loading", "onTheRoad"];

/** "open" turns "expired" once its time passed (before the job runs). */
export const effectiveStatus = (request, now = new Date()) =>
    request.status === "open" && new Date(request.expiresAt).getTime() <= now.getTime() ? "expired" : request.status;
const isWaiting = (request, now) => effectiveStatus(request, now) === "open";

/* --------------------------------------------------
   Matching (pure, tested)
-------------------------------------------------- */

/** MongoDB filter of the transporters who receive a request. */
export function transportersForRequestFilter(request) {
    const base = { status: "active", userId: { $ne: request.clientId } };
    if (request.directTransporterId) return { ...base, _id: request.directTransporterId };
    const filter = { ...base };
    if (request.kind === "intercity") {
        filter.serviceArea = { $in: ["intercity", "both"] };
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
    return filter;
}

const coversCity = (profile, city) => !(profile.intercityCities || []).length || (profile.intercityCities || []).some((item) => sameArea(item, city));

/** Can this transporter answer this request? (same rules as the filter above) */
export function transporterCanAnswer(profile, request) {
    if (!profile || profile.status !== "active" || sameUser(profile.userId, request.clientId)) return false;
    if (request.directTransporterId) return String(request.directTransporterId) === String(profile._id);
    if (request.kind === "intercity") {
        if (!["intercity", "both"].includes(profile.serviceArea)) return false;
        const fromHere = sameArea(profile.baseCity, request.pickup.city) && coversCity(profile, request.destination.city);
        const fromThere = sameArea(profile.baseCity, request.destination.city) && coversCity(profile, request.pickup.city);
        if (!fromHere && !fromThere) return false;
    } else if (!["city", "both"].includes(profile.serviceArea) || !sameArea(profile.baseCity, request.pickup.city)) return false;
    if (request.weightKg && (profile.vehicle?.capacityKg || 0) < request.weightKg) return false;
    if (request.vehicleType && profile.vehicle?.type !== request.vehicleType) return false;
    if (request.category && request.category !== "other" && !(profile.services || []).some((service) => service === request.category || service === "other")) return false;
    return true;
}

/** Open requests a transporter can answer (board). */
export function requestsForTransporterFilter(profile, now = new Date()) {
    const city = areaCondition(profile.baseCity);
    const or = [{ directTransporterId: profile._id }];
    const areas = [];
    if (["city", "both"].includes(profile.serviceArea)) areas.push({ kind: "city", "pickup.city": city });
    if (["intercity", "both"].includes(profile.serviceArea)) {
        const covered = (profile.intercityCities || []).length ? { $in: (profile.intercityCities || []).flatMap((item) => areaCondition(item).$in) } : null;
        areas.push({ kind: "intercity", "pickup.city": city, ...(covered ? { "destination.city": covered } : {}) });
        areas.push({ kind: "intercity", "destination.city": city, ...(covered ? { "pickup.city": covered } : {}) });
    }
    const capacity = profile.vehicle?.capacityKg || 0;
    const services = profile.services || [];
    for (const area of areas) {
        or.push({
            ...area,
            directTransporterId: null,
            $and: [
                { $or: [{ weightKg: null }, { weightKg: { $lte: capacity } }] },
                { $or: [{ vehicleType: "" }, { vehicleType: profile.vehicle?.type || "" }] },
                ...(services.includes("other") ? [] : [{ category: { $in: [...services, "other"] } }]),
            ],
        });
    }
    return { status: "open", expiresAt: { $gt: now }, clientId: { $ne: profile.userId }, $or: or };
}

/* --------------------------------------------------
   Views
-------------------------------------------------- */

export function toOfferView(offer, { transporter = null, rating = null, now = new Date() } = {}) {
    return {
        id: String(offer._id),
        price: offer.price,
        availableAt: offer.availableAt,
        helpers: offer.helpers || 0,
        message: offer.message || "",
        status: offer.status,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt,
        transporter: transporter ? toTransporterView(transporter.profile, { owner: transporter.user, rating, now }) : null,
    };
}

const placeView = (place = {}) => ({
    city: place.city || "",
    address: place.address || "",
    lat: place.lat ?? null,
    lng: place.lng ?? null,
    floor: place.floor || 0,
    elevator: Boolean(place.elevator),
});

export function toRequestView(request, { viewer = "client", now = new Date(), client = null, offers = null, myOffer = null, transporter = null, contact = null, offersCount = null } = {}) {
    const mine = viewer === "client";
    const chosen = viewer === "chosen";
    return {
        id: String(request._id),
        role: viewer,
        isMine: mine,
        pickup: placeView(request.pickup),
        destination: placeView(request.destination),
        kind: request.kind,
        distanceKm: request.distanceKm ?? null,
        when: request.when,
        scheduledAt: request.scheduledAt,
        flexibleDate: Boolean(request.flexibleDate),
        category: request.category,
        description: request.description || "",
        weightKg: request.weightKg ?? null,
        loadSize: request.loadSize,
        helpersNeeded: request.helpersNeeded || 0,
        extras: request.extras || [],
        vehicleType: request.vehicleType || "",
        budget: request.budget ?? null,
        note: request.note || "",
        status: effectiveStatus(request, now),
        expiresAt: request.expiresAt,
        direct: Boolean(request.directTransporterId),
        tripId: request.tripId ? String(request.tripId) : null, // booked on a return trip
        price: mine || chosen ? request.price ?? null : null,
        jobStatus: mine || chosen ? request.jobStatus || "" : "",
        statusTimes: request.statusTimes instanceof Map ? Object.fromEntries(request.statusTimes) : request.statusTimes || {},
        cancelledBy: request.cancelledBy || null,
        cancelReason: request.cancelReason || null,
        rated: mine ? Boolean(request.clientRated) : chosen ? Boolean(request.transporterRated) : false,
        createdAt: request.createdAt,
        ...(offers ? { offers } : {}),
        ...(offersCount !== null ? { offersCount } : {}),
        ...(myOffer !== null ? { myOffer } : {}),
        ...(transporter ? { transporter } : {}),
        ...(client ? { client: { id: String(client._id), name: [client.firstName, client.lastName ? `${String(client.lastName).charAt(0)}.` : ""].filter(Boolean).join(" "), profileImage: client.profileImage || "", rating: client.rating || null } } : {}),
        contact,
    };
}

async function transportersById(ids) {
    const profiles = await TransporterProfile.find({ _id: { $in: ids } }).lean();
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

/** Send the request to the matching transporters (in-app alert for those who keep it on, WhatsApp). */
export async function dispatchRequest(request, io, now = new Date()) {
    const transporters = await TransporterProfile.find(transportersForRequestFilter(request)).select("userId alerts available availableAt").limit(LIMITS.maxRecipients).lean();
    const ids = transporters.map((item) => item._id);
    await TransportRequest.updateOne({ _id: request._id }, { $set: { notifiedTransporters: ids } });
    // Alerts: those who keep request alerts on (available ones first, for "now" requests).
    const alerted = transporters
        .filter((item) => item.alerts?.requests !== false)
        .sort((a, b) => Number(isAvailable(b, now)) - Number(isAvailable(a, now)));
    notifyNewRequest({ io, request, transporters: alerted });
    sendExternalTransportAlerts(request, alerted, { now }).catch((error) => console.error("[Transporter] External alerts:", error.message));
    return ids.length;
}

export async function createTransportRequest(req, res) {
    try {
        const now = new Date();
        const { data, errors } = buildTransportRequest(req.body || {}, now);
        if (Object.keys(errors).length) return badRequest(res, errors);

        let directTransporterId = null;
        if (req.body?.transporterId) {
            if (!isId(req.body.transporterId)) return res.status(400).json({ success: false, message: "Invalid transporter." });
            const direct = await TransporterProfile.findById(req.body.transporterId).select("userId status").lean();
            if (!direct || direct.status !== "active" || (await isPublisherSuspended(direct.userId))) return res.status(404).json({ success: false, message: "This transporter is not available." });
            if (sameUser(direct.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own profile." });
            directTransporterId = direct._id;
        }
        const open = await TransportRequest.countDocuments({ clientId: req.user.userId, status: "open", expiresAt: { $gt: now } });
        if (open >= 10) return res.status(429).json({ success: false, message: "You already have 10 open requests: close some first." });

        const request = await TransportRequest.create({ ...data, clientId: req.user.userId, directTransporterId });
        const reached = await dispatchRequest(request.toObject(), ioOf(req), now);
        return res.status(201).json({ success: true, requestId: String(request._id), reached });
    } catch (error) {
        console.error("[Transporter] Create request error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your request." });
    }
}

export async function repostTransportRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const old = await TransportRequest.findById(req.params.id).lean();
        if (!old || !sameUser(old.clientId, req.user.userId)) return notFound(res);
        if (!["expired", "cancelled"].includes(effectiveStatus(old, now))) return res.status(400).json({ success: false, message: "This request is still open." });
        const body = { ...old, transporterId: undefined };
        // A booked date in the past (or too close): "as soon as possible".
        if (old.when === "scheduled" && (!old.scheduledAt || new Date(old.scheduledAt).getTime() < now.getTime() + (LIMITS.scheduledCloseMinutes + 30) * 60000)) {
            body.when = "now";
            body.scheduledAt = null;
        }
        const { data, errors } = buildTransportRequest(body, now);
        if (Object.keys(errors).length) return badRequest(res, errors);
        const request = await TransportRequest.create({ ...data, expiresAt: requestExpiry(data, now), clientId: req.user.userId });
        const reached = await dispatchRequest(request.toObject(), ioOf(req), now);
        return res.status(201).json({ success: true, requestId: String(request._id), reached });
    } catch (error) {
        console.error("[Transporter] Repost error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your request again." });
    }
}

/* --------------------------------------------------
   Lists
-------------------------------------------------- */

export async function listMyTransportRequests(req, res) {
    try {
        const now = new Date();
        const requests = await TransportRequest.find({ clientId: req.user.userId }).sort({ createdAt: -1 }).limit(100).lean();
        const counts = await TransportOffer.aggregate([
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
        console.error("[Transporter] My requests error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your requests." });
    }
}

export async function listBoard(req, res) {
    try {
        const now = new Date();
        const profile = await TransporterProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return res.status(200).json({ success: true, profile: null, requests: [] });
        const requests =
            profile.status === "active" ? await TransportRequest.find(requestsForTransporterFilter(profile, now)).sort({ createdAt: -1 }).limit(100).lean() : [];
        const myOffers = await TransportOffer.find({ transporterId: profile._id, requestId: { $in: requests.map((request) => request._id) } }).lean();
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
                alerts: { requests: profile.alerts?.requests !== false, sound: profile.alerts?.sound !== false, whatsapp: Boolean(profile.alerts?.whatsapp) },
            },
            requests: requests
                .filter((request) => offerOf.get(String(request._id))?.status !== "declined")
                .map((request) => toRequestView(request, { viewer: "transporter", now, client: userOf.get(String(request.clientId)), myOffer: offerOf.has(String(request._id)) ? toOfferView(offerOf.get(String(request._id))) : null })),
        });
    } catch (error) {
        console.error("[Transporter] Board error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the requests." });
    }
}

export async function listMyJobs(req, res) {
    try {
        const now = new Date();
        const history = req.query.tab === "history";
        const filter = history
            ? { transporterUserId: req.user.userId, $or: [{ jobStatus: { $in: ["delivered", "cancelled"] } }, { status: "cancelled" }] }
            : { transporterUserId: req.user.userId, status: "accepted", jobStatus: { $in: ACTIVE_JOB } };
        const jobs = await TransportRequest.find(filter).sort(history ? { updatedAt: -1 } : { scheduledAt: 1, createdAt: -1 }).limit(100).lean();
        const users = await User.find({ _id: { $in: jobs.map((job) => job.clientId) } }).select("firstName lastName profileImage").lean();
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        return res.status(200).json({ success: true, jobs: jobs.map((job) => toRequestView(job, { viewer: "chosen", now, client: userOf.get(String(job.clientId)) })) });
    } catch (error) {
        console.error("[Transporter] Jobs error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your jobs." });
    }
}

/* --------------------------------------------------
   One request
-------------------------------------------------- */

export async function getTransportRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const request = await TransportRequest.findById(req.params.id).lean();
        if (!request) return notFound(res);
        const userId = req.user.userId;

        // The client: every offer, the chosen transporter (+ phone while the job is on).
        if (sameUser(request.clientId, userId)) {
            const offers = await TransportOffer.find({ requestId: request._id, status: { $in: ["pending", "accepted", "declined"] } }).sort({ price: 1, createdAt: 1 }).lean();
            const ids = [...offers.map((offer) => offer.transporterId), ...(request.transporterId ? [request.transporterId] : [])];
            const transporters = await transportersById(ids);
            const ratings = await ratingsFor([...transporters.values()].map((item) => item.profile.userId));
            let contact = null;
            let chosen = null;
            const picked = request.transporterId ? transporters.get(String(request.transporterId)) : null;
            if (picked) {
                chosen = { ...toTransporterView(picked.profile, { owner: picked.user, now, rating: ratings.get(String(picked.profile.userId)) }), plate: picked.profile.vehicle?.plate || "" };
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
                        .filter((offer) => transporters.has(String(offer.transporterId)) && transporters.get(String(offer.transporterId)).user?.accountStatus !== "suspended")
                        .map((offer) => {
                            const item = transporters.get(String(offer.transporterId));
                            return toOfferView(offer, { transporter: item, rating: ratings.get(String(item.profile.userId)), now });
                        }),
                    transporter: chosen,
                    contact,
                }),
            });
        }

        // A transporter.
        const profile = await TransporterProfile.findOne({ userId }).lean();
        const isChosen = sameUser(request.transporterUserId, userId);
        if (!profile || (!isChosen && !transporterCanAnswer(profile, request))) return notFound(res);
        const client = await User.findById(request.clientId).select(OWNER_CONTACT_FIELDS).lean();
        const rating = client ? (await clientRatings([client._id])).get(String(client._id)) || null : null;
        if (isChosen) {
            const live = request.status === "accepted" && ACTIVE_JOB.includes(request.jobStatus);
            return res.status(200).json({ success: true, request: toRequestView(request, { viewer: "chosen", now, client: client && { ...client, rating }, contact: live ? contactOf(client) : null }) });
        }
        const myOffer = await TransportOffer.findOne({ requestId: request._id, transporterId: profile._id }).lean();
        if (request.status !== "open" && !myOffer) return notFound(res);
        return res.status(200).json({
            success: true,
            request: toRequestView(request, { viewer: "transporter", now, client: client && { ...client, rating }, myOffer: myOffer ? toOfferView(myOffer) : null }),
        });
    } catch (error) {
        console.error("[Transporter] Request details error:", error);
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
        const [request, profile] = await Promise.all([TransportRequest.findById(req.params.id).lean(), TransporterProfile.findOne({ userId: req.user.userId }).lean()]);
        if (!profile) return res.status(400).json({ success: false, code: "NO_PROFILE", message: "Publish your transporter profile to send prices." });
        if (!request || !transporterCanAnswer(profile, request)) return notFound(res);
        if (!isWaiting(request, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed." });
        const { data, errors } = buildOffer(req.body || {}, request, now);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const existing = await TransportOffer.findOne({ requestId: request._id, transporterId: profile._id });
        if (existing && existing.status === "declined") return res.status(409).json({ success: false, code: "DECLINED", message: "The client declined your price." });
        const offer = existing || new TransportOffer({ requestId: request._id, transporterId: profile._id, transporterUserId: profile.userId });
        offer.set({ ...data, status: "pending" });
        await offer.save();
        notifyNewOffer({ io: ioOf(req), request, offer: offer.toObject(), name: profile.companyName || profile.firstName });
        return res.status(existing ? 200 : 201).json({ success: true, offer: toOfferView(offer.toObject()) });
    } catch (error) {
        console.error("[Transporter] Offer error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your price." });
    }
}

export async function withdrawOffer(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const offer = await TransportOffer.findOneAndUpdate(
            { requestId: req.params.id, transporterUserId: req.user.userId, status: "pending" },
            { $set: { status: "withdrawn", answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!offer) return res.status(404).json({ success: false, message: "No price to withdraw." });
        const request = await TransportRequest.findById(req.params.id).select("clientId").lean();
        if (request) emitUpdate(ioOf(req), [request.clientId], { type: "offer:withdrawn", requestId: String(req.params.id) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Withdraw error:", error);
        return res.status(500).json({ success: false, message: "Unable to withdraw your price." });
    }
}

export async function acceptOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return notFound(res);
        const now = new Date();
        const request = await TransportRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.clientId, req.user.userId)) return notFound(res);
        if (!isWaiting(request, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed: post it again." });
        const offer = await TransportOffer.findOne({ _id: req.params.offerId, requestId: request._id, status: "pending" }).lean();
        if (!offer) return res.status(409).json({ success: false, code: "OFFER_GONE", message: "This price is no longer available." });
        if (await isPublisherSuspended(offer.transporterUserId)) return res.status(409).json({ success: false, code: "OFFER_GONE", message: "This transporter is no longer available." });

        // Only one accept wins (two clicks, two tabs).
        const accepted = await TransportRequest.findOneAndUpdate(
            { _id: request._id, status: "open" },
            {
                $set: {
                    status: "accepted",
                    offerId: offer._id,
                    transporterId: offer.transporterId,
                    transporterUserId: offer.transporterUserId,
                    price: offer.price,
                    jobStatus: "accepted",
                    "statusTimes.accepted": now,
                    // A move "as soon as possible" gets the date the transporter offered.
                    ...(request.when === "now" && offer.availableAt ? { scheduledAt: offer.availableAt } : {}),
                },
            },
            { returnDocument: "after" }
        ).lean();
        if (!accepted) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed." });

        await TransportOffer.updateOne({ _id: offer._id }, { $set: { status: "accepted", answeredAt: now } });
        const others = await TransportOffer.find({ requestId: request._id, _id: { $ne: offer._id }, status: "pending" }).select("transporterUserId").lean();
        await TransportOffer.updateMany({ requestId: request._id, _id: { $ne: offer._id }, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        notifyOfferAccepted({ io: ioOf(req), request: accepted, offer, others: others.map((other) => other.transporterUserId) });
        return res.status(200).json({ success: true, requestId: String(accepted._id) });
    } catch (error) {
        console.error("[Transporter] Accept error:", error);
        return res.status(500).json({ success: false, message: "Unable to accept this price." });
    }
}

export async function declineOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return notFound(res);
        const request = await TransportRequest.findById(req.params.id).select("clientId status pickup destination").lean();
        if (!request || !sameUser(request.clientId, req.user.userId)) return notFound(res);
        const offer = await TransportOffer.findOneAndUpdate(
            { _id: req.params.offerId, requestId: request._id, status: "pending" },
            { $set: { status: "declined", answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!offer) return res.status(404).json({ success: false, message: "This price is no longer available." });
        notifyOfferDeclined({ io: ioOf(req), request, offer });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Decline error:", error);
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
        const request = await TransportRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.transporterUserId, req.user.userId) || request.status !== "accepted") return notFound(res);
        if (!(JOB_NEXT[request.jobStatus] || []).includes(next)) return res.status(400).json({ success: false, message: "This step is not possible now." });
        const now = new Date();
        const updated = await TransportRequest.findOneAndUpdate(
            { _id: request._id, jobStatus: request.jobStatus },
            { $set: { jobStatus: next, [`statusTimes.${next}`]: now } },
            { returnDocument: "after" }
        ).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The job changed, refresh the page." });
        if (next === "delivered") await TransporterProfile.updateOne({ _id: request.transporterId }, { $inc: { completedJobs: 1 } });
        notifyJobStatus({ io: ioOf(req), request: updated });
        return res.status(200).json({ success: true, jobStatus: next });
    } catch (error) {
        console.error("[Transporter] Status error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the job." });
    }
}

export async function cancelTransportRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const request = await TransportRequest.findById(req.params.id).lean();
        if (!request) return notFound(res);
        const isClient = sameUser(request.clientId, req.user.userId);
        const isTransporter = sameUser(request.transporterUserId, req.user.userId);
        if (!isClient && !isTransporter) return notFound(res);
        const status = effectiveStatus(request, now);
        // Once the things are loaded, the job goes to the end.
        const cancellable = status === "open" || (status === "accepted" && ["accepted", "onTheWay"].includes(request.jobStatus));
        if (!cancellable || (isTransporter && status !== "accepted")) return res.status(400).json({ success: false, message: "This transport cannot be cancelled now." });

        const by = isClient ? "client" : "transporter";
        const update = { status: "cancelled", cancelledBy: by, cancelReason: cancelReason(req.body?.reason), "statusTimes.cancelled": now };
        if (status === "accepted") update.jobStatus = "cancelled";
        const updated = await TransportRequest.findOneAndUpdate({ _id: request._id, status: request.status, jobStatus: request.jobStatus }, { $set: update }, { returnDocument: "after" }).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The request changed, refresh the page." });
        const pending = await TransportOffer.find({ requestId: request._id, status: "pending" }).select("transporterUserId").lean();
        await TransportOffer.updateMany({ requestId: request._id, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        // Booked on a return trip: the space comes back to the trip.
        await releaseBooking(updated, { io: ioOf(req) });
        notifyCancelled({ io: ioOf(req), request: updated, by, pendingUserIds: pending.map((offer) => offer.transporterUserId) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Cancel error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel." });
    }
}

export async function reviewJob(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const request = await TransportRequest.findById(req.params.id).lean();
        if (!request || request.jobStatus !== "delivered") return res.status(400).json({ success: false, message: "You can rate after the delivery." });
        const target = transportTarget(request, req.user.userId);
        if (!target) return notFound(res);
        if (request[target.flag]) return res.status(409).json({ success: false, message: "You already rated this transport." });
        const { data, errors } = buildReviewInput(req.body || {}, { service: "transporter", kind: "deal", role: target.role });
        if (Object.keys(errors).length) return badRequest(res, errors);
        const review = await saveDealReview({ service: "transporter", subject: { type: "transport", id: request._id, title: target.title, link: target.link }, reviewer: req.user.userId, reviewedUser: target.reviewedUser, role: target.role, data });
        await TransportRequest.updateOne({ _id: request._id }, { $set: { [target.flag]: true } });
        notifyNewReview({ io: req.app?.get?.("io"), review, path: "/transporter/reviews" });
        return res.status(201).json({ success: true });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already rated this transport." });
        console.error("[Transporter] Review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your rating." });
    }
}

