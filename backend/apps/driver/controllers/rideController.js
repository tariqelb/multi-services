// backend/apps/driver/controllers/rideController.js
//
// Ride requests: the client sets the pickup and the destination (never the
// price); the matching taxi drivers answer with their price; the client
// accepts one offer (the others are closed) or rejects them.
//
//   POST   /api/driver/requests                        ask for a taxi (now or later)
//   GET    /api/driver/requests/mine?scope=active|history   my requests (client)
//   GET    /api/driver/requests/for-me                 open requests a driver can answer
//   GET    /api/driver/rides/driving?scope=active|history  rides I drive (driver)
//   GET    /api/driver/requests/:id                    the request / ride (client or driver)
//   POST   /api/driver/requests/:id/cancel             { reason }  client or chosen driver
//   POST   /api/driver/requests/:id/repost             ask again (expired / cancelled)
//   POST   /api/driver/requests/:id/offers             { price, etaMinutes, message }  driver (send or change)
//   DELETE /api/driver/requests/:id/offers/mine        driver withdraws his price
//   POST   /api/driver/requests/:id/offers/:offerId/accept   client
//   POST   /api/driver/requests/:id/offers/:offerId/decline  client
//   PATCH  /api/driver/requests/:id/status             { status }  driver: onTheWay, arrived, started, completed
//   POST   /api/driver/requests/:id/review             { rating, comment }  after the ride, both ways
//   POST   /api/driver/requests/:id/confirm            chosen driver: "I will be there" (scheduled ride)
//   chat between the client and each driver: controllers/rideChatController.js
//
// A request is a taxi ride (service "ride") or a parcel carried by a taxi
// going that way (service "parcel": what, the pickup place, the recipient).
// Only drivers who accept parcels receive parcel requests.
//
// Who receives a request: active drivers of the pickup city
//   - inside the city: drivers working in the city; "now": online ones, within
//     5 km of the pickup when both positions are known;
//   - to another city: drivers working to other cities (going to that city,
//     or to any city when they listed none); "now": online ones.
// Phone numbers are shared only between the client and the chosen driver.

import DriverProfile from "../models/DriverProfile.js";
import { notifyNewReview } from "../../main/services/reviews/reviewNotifier.js";
import { buildReviewInput, saveDealReview } from "../../main/services/reviews/reviewCore.js";
import { rideTarget } from "../services/reviewAdapter.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { getSuspendedUserIds, isPublisherSuspended } from "../../main/services/accountStatus.js";
import { LIMITS, RIDE_NEXT } from "../utils/driverOptions.js";
import { buildOffer, buildRideRequest, readCancelReason, requestExpiry } from "../utils/driverValidation.js";
import { areaCondition, cleanPoint, distanceKm, sameArea } from "../utils/geo.js";
import { sendExternalDriverAlerts } from "../services/driverExternalAlerts.js";
import { refuseIfBlocked } from "../services/taxiBlocks.js";
import { isId, isOnline, ratingsFor, sameUser, toDriverView } from "./driverProfileController.js";
import {
    emitUpdate,
    notifyCancelled,
    notifyDriverNear,
    notifyNewOffer,
    notifyNewRequest,
    notifyOfferAccepted,
    notifyOfferDeclined,
    notifyRideConfirmed,
    notifyRideStatus,
} from "../services/rideNotifier.js";
import { suggestRidePrice } from "../services/ridePricing.js";

const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Ride not found." });
const ioOf = (req) => req.app?.get?.("io");
const MAX_RECIPIENTS = 200;

/** Open and still waiting for offers. */
export const isWaiting = (request, now = new Date()) => request?.status === "open" && new Date(request.expiresAt) > now;

/** "expired" for an open request past its time (the job closes them every minute). */
export const effectiveStatus = (request, now = new Date()) => (request.status === "open" && new Date(request.expiresAt) <= now ? "expired" : request.status);

/* --------------------------------------------------
   Matching drivers <-> requests (pure, tested)
-------------------------------------------------- */

/**
 * MongoDB filter of the drivers who can receive a request: active drivers
 * working in the pickup city or its metro area (Agadir, Inezgane, Aït Melloul...).
 *   onlineOnly: only the drivers online now.
 */
export function driversForRequestFilter(request, now = new Date(), { onlineOnly = request.when === "now" } = {}) {
    const filter = { status: "active", userId: { $ne: request.clientId }, baseCity: areaCondition(request.pickup.city) };
    const parcels = request.service === "parcel" ? { acceptsParcels: { $ne: false } } : {};
    if (request.directDriverId) return { status: "active", userId: { $ne: request.clientId }, _id: request.directDriverId, ...parcels };
    Object.assign(filter, parcels);

    if (request.kind === "intercity") {
        filter.serviceArea = { $in: ["intercity", "both"] };
        filter.$or = [{ intercityCities: areaCondition(request.destination.city) }, { intercityCities: { $size: 0 } }];
    } else {
        filter.serviceArea = { $in: ["city", "both"] };
    }
    if (onlineOnly) {
        filter.online = true;
        filter.lastSeenAt = { $gte: new Date(now.getTime() - LIMITS.onlineStaleHours * 3600000) };
    }
    return filter;
}

/** A driver's position, when it is recent enough to say where he is. */
export const freshDriverPoint = (driver, now = new Date()) =>
    driver?.location?.lat != null && driver.locationUpdatedAt && now.getTime() - new Date(driver.locationUpdatedAt).getTime() <= LIMITS.driverLocationFreshMinutes * 60000
        ? driver.location
        : null;

/** City rides now: keep drivers near the pickup when both positions are known (and recent). */
export function nearbyDrivers(request, drivers = [], now = new Date()) {
    const pickup = request.pickup?.lat != null ? request.pickup : null;
    if (request.kind !== "city" || request.when !== "now" || !pickup || request.directDriverId) return drivers;
    return drivers.filter((driver) => {
        const distance = distanceKm(pickup, freshDriverPoint(driver, now));
        return distance === null || distance <= LIMITS.nearbyKm;
    });
}

/** Drivers to alert (notification, sound, WhatsApp) for a request: parcel alerts can be off. Pure. */
export const alertedDrivers = (request, drivers = []) => (request?.service === "parcel" ? drivers.filter((driver) => driver.alerts?.parcels !== false) : drivers);

/** Can this driver answer this request? (pure; same rules as the filter above, without "online") */
export function driverCanAnswer(profile, request) {
    if (!profile || profile.status !== "active" || !request) return false;
    if (sameUser(profile.userId, request.clientId)) return false;
    if (request.service === "parcel" && profile.acceptsParcels === false) return false;
    if (request.directDriverId) return String(request.directDriverId) === String(profile._id);
    if (!sameArea(profile.baseCity, request.pickup?.city)) return false;
    if (request.kind === "intercity") {
        if (!["intercity", "both"].includes(profile.serviceArea)) return false;
        const cities = profile.intercityCities || [];
        return !cities.length || cities.some((city) => sameArea(city, request.destination?.city));
    }
    return ["city", "both"].includes(profile.serviceArea);
}

/** Open requests a driver may see in "Requests for me" (MongoDB filter). */
export function requestsForDriverFilter(profile, now = new Date()) {
    const kinds = [];
    if (["city", "both"].includes(profile.serviceArea)) kinds.push({ kind: "city" });
    if (["intercity", "both"].includes(profile.serviceArea)) {
        const cities = profile.intercityCities || [];
        kinds.push(cities.length ? { kind: "intercity", "destination.city": { $in: cities.flatMap((city) => areaCondition(city).$in) } } : { kind: "intercity" });
    }
    return {
        status: "open",
        expiresAt: { $gt: now },
        clientId: { $ne: profile.userId },
        ...(profile.acceptsParcels === false ? { service: { $ne: "parcel" } } : {}),
        $or: [
            { directDriverId: profile._id },
            { directDriverId: null, "pickup.city": areaCondition(profile.baseCity), $or: kinds.length ? kinds : [{ _id: null }] },
        ],
    };
}

/* --------------------------------------------------
   Views
-------------------------------------------------- */

const shortName = (user) => (user ? [user.firstName, user.lastName ? `${String(user.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "");

const contactOf = (user) => {
    if (!user) return null;
    const contact = contactFromOwner(user);
    return { phone: contact.phone, whatsappNumber: contact.whatsappNumber, contactVerified: contact.contactVerified };
};

export function toOfferView(offer, { driver = null, rating = null, now = new Date() } = {}) {
    return {
        id: String(offer._id),
        price: offer.price,
        etaMinutes: offer.etaMinutes ?? null,
        message: offer.message || "",
        status: offer.status,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt,
        driver: driver ? toDriverView(driver.profile, { owner: driver.user, now, rating }) : null,
    };
}

/**
 * A request as one person sees it.
 *   viewer: "client" | "driver" (a driver answering) | "chosen" (the driver of the accepted ride)
 */
/**
 * Live position of the driver for the client: while the ride is going on and
 * the position is fresh. distanceKm: to the pickup (before), to the destination (in the taxi).
 */
export function liveLocationView(request, now = new Date()) {
    const location = request.driverLocation;
    if (request.status !== "accepted" || !LIVE_STEPS.includes(request.rideStatus) || location?.lat == null || !location.at) return null;
    if (now.getTime() - new Date(location.at).getTime() > LIMITS.locationFreshMinutes * 60000) return null;
    const target = request.rideStatus === "started" ? request.destination : request.pickup;
    const distance = target?.lat != null ? distanceKm(location, target) : null;
    return {
        lat: location.lat,
        lng: location.lng,
        heading: location.heading ?? null,
        at: location.at,
        distanceKm: distance,
        // Rough minutes at 25 km/h in town, 70 km/h between cities.
        etaMinutes: distance === null ? null : Math.max(1, Math.round((distance / (request.kind === "intercity" ? 70 : 25)) * 60)),
    };
}

export const LIVE_STEPS = ["accepted", "onTheWay", "arrived", "started"];

/**
 * The parcel as one person sees it: the recipient's phone only for the client
 * and the chosen driver (while the ride is on).
 */
export function parcelView(request, { mine = false, chosen = false } = {}) {
    if (request.service !== "parcel" || !request.parcel) return null;
    const parcel = request.parcel;
    return {
        size: parcel.size || "small",
        description: parcel.description || "",
        fragile: Boolean(parcel.fragile),
        pickupNote: parcel.pickupNote || "",
        recipientName: parcel.recipientName || "",
        ...(mine || chosen ? { recipientPhone: parcel.recipientPhone || "" } : {}),
    };
}

/** Scheduled ride with a driver: is he asked to confirm, did he confirm? */
export function confirmationView(request) {
    if (request.when !== "scheduled" || request.status !== "accepted" || !request.driverId) return null;
    return { confirmed: Boolean(request.driverConfirmedAt), confirmedAt: request.driverConfirmedAt || null, canConfirm: !request.driverConfirmedAt && request.rideStatus === "accepted" };
}

export function toRequestView(request, { viewer = "client", now = new Date(), client = null, offers = null, myOffer = null, driver = null, contact = null, offersCount = null, live = null } = {}) {
    const mine = viewer === "client";
    const chosen = viewer === "chosen";
    return {
        id: String(request._id),
        service: request.service || "ride",
        parcel: parcelView(request, { mine, chosen }),
        confirmation: confirmationView(request),
        kind: request.kind,
        pickup: request.pickup,
        destination: request.destination,
        distanceKm: request.distanceKm ?? null,
        when: request.when,
        scheduledAt: request.scheduledAt,
        passengers: request.passengers,
        luggage: Boolean(request.luggage),
        note: request.note || "",
        direct: Boolean(request.directDriverId),
        status: effectiveStatus(request, now),
        expiresAt: request.expiresAt,
        createdAt: request.createdAt,
        price: request.price ?? null,
        rideStatus: request.rideStatus || "",
        statusTimes: request.statusTimes instanceof Map ? Object.fromEntries(request.statusTimes) : request.statusTimes || {},
        cancelledBy: request.cancelledBy || "",
        cancelReason: request.cancelReason || "",
        role: viewer,
        isMine: mine,
        rated: mine ? Boolean(request.clientRated) : chosen ? Boolean(request.driverRated) : false,
        ...(mine ? { driversReached: (request.notifiedDrivers || []).length } : {}),
        client: client ? { id: String(client._id), name: shortName(client), profileImage: client.profileImage || "", rating: client.rating || null } : null,
        ...(offers ? { offers } : {}),
        ...(offersCount !== null ? { offersCount } : {}),
        ...(myOffer ? { myOffer } : {}),
        ...(driver ? { driver } : {}),
        ...(contact ? { contact } : {}),
        ...(live ? { live } : {}),
    };
}

/** Driver profiles + accounts by profile id. */
async function driversById(ids) {
    const profiles = await DriverProfile.find({ _id: { $in: ids } }).lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("firstName lastName profileImage").lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    return new Map(profiles.map((profile) => [String(profile._id), { profile, user: userOf.get(String(profile.userId)) }]));
}

/** Map(userId -> { average, count }) of the ratings received as a client. */
const clientRatings = (userIds) => ratingsFor(userIds, "client");

/* --------------------------------------------------
   Client: ask for a taxi
-------------------------------------------------- */

/**
 * Find the drivers of a request, save them on it and notify them.
 *   now:    the online drivers near the pickup; when none is online, every
 *           driver of the area is told (a client is waiting: go online).
 *   later:  every driver of the area.
 */
export async function dispatchRequest(request, io, now = new Date()) {
    const suspended = await getSuspendedUserIds();
    const find = async (onlineOnly) => {
        const filter = driversForRequestFilter(request, now, { onlineOnly });
        if (suspended.length) filter.userId = { $ne: request.clientId, $nin: suspended };
        return DriverProfile.find(filter).select("userId location locationUpdatedAt online lastSeenAt alerts").limit(MAX_RECIPIENTS).lean();
    };

    let drivers = nearbyDrivers(request, await find(request.when === "now" && !request.directDriverId), now);
    let offline = false;
    if (!drivers.length && request.when === "now" && !request.directDriverId) {
        drivers = await find(false);
        offline = drivers.length > 0;
    }
    await RideRequest.updateOne({ _id: request._id }, { $set: { notifiedDrivers: drivers.map((driver) => driver._id) } });
    console.log(
        `[Driver] Request ${request._id} (${request.kind}, ${request.when}, ${request.pickup?.city} -> ${request.destination?.city}) sent to ${drivers.length} driver(s)${offline ? " (none online: all drivers of the area)" : ""}.`
    );
    // Parcels: the drivers who turned parcel alerts off still see them in their list, without alert.
    const alerted = alertedDrivers(request, drivers);
    notifyNewRequest({ io, request, drivers: alerted, offline });
    // WhatsApp / SMS for the drivers who turned them on (never blocks the request).
    sendExternalDriverAlerts(request, alerted, { now }).catch((error) => console.error("[Driver] External alerts failed:", error.message));
    return drivers.length;
}

export async function createRideRequest(req, res) {
    try {
        const now = new Date();
        const { data, errors } = buildRideRequest(req.body || {}, now);
        if (Object.keys(errors).length) return badRequest(res, errors);
        if (await refuseIfBlocked(res, req.user.userId, "client")) return undefined;

        // Sent to one driver only (from his profile).
        let directDriverId = null;
        if (req.body?.driverId) {
            if (!isId(req.body.driverId)) return badRequest(res, { driverId: "Invalid driver." });
            const driver = await DriverProfile.findById(req.body.driverId).lean();
            if (!driver || driver.status !== "active" || (await isPublisherSuspended(driver.userId))) {
                return res.status(404).json({ success: false, message: "This driver is not available." });
            }
            if (sameUser(driver.userId, req.user.userId)) return badRequest(res, { driverId: "You cannot ask your own taxi." });
            directDriverId = driver._id;
        }

        // One waiting request at a time (the client can cancel it first).
        const waiting = await RideRequest.findOne({ clientId: req.user.userId, status: "open", when: "now", expiresAt: { $gt: now } }).select("_id").lean();
        if (waiting && data.when === "now") {
            return res.status(409).json({ success: false, code: "ALREADY_WAITING", requestId: String(waiting._id), message: "You already have a request waiting for offers." });
        }

        const request = await RideRequest.create({ ...data, directDriverId, clientId: req.user.userId, expiresAt: requestExpiry(data, now) });
        const reached = await dispatchRequest(request.toObject(), ioOf(req), now);
        return res.status(201).json({ success: true, request: toRequestView(request.toObject(), { offers: [] }), driversReached: reached });
    } catch (error) {
        console.error("[Driver] Request error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your request." });
    }
}

export async function repostRideRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const old = await RideRequest.findById(req.params.id).lean();
        if (!old || !sameUser(old.clientId, req.user.userId)) return notFound(res);
        const now = new Date();
        const status = effectiveStatus(old, now);
        if (!["expired", "cancelled"].includes(status)) return res.status(400).json({ success: false, message: "This request is still active." });

        const body = {
            pickup: old.pickup,
            destination: old.destination,
            passengers: old.passengers,
            luggage: old.luggage,
            note: old.note,
            service: old.service || "ride",
            parcel: old.parcel || undefined,
            // A scheduled ride whose time passed (or is too close) becomes "now".
            when: old.when === "scheduled" && new Date(old.scheduledAt).getTime() > now.getTime() + LIMITS.minScheduleMinutes * 60000 ? "scheduled" : "now",
            scheduledAt: old.scheduledAt,
            driverId: undefined,
        };
        req.body = body;
        return createRideRequest(req, res);
    } catch (error) {
        console.error("[Driver] Repost error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your request again." });
    }
}

export async function listMyRequests(req, res) {
    try {
        const now = new Date();
        const active = req.query.scope !== "history";
        const filter = { clientId: req.user.userId };
        if (active) {
            filter.$or = [
                { status: "open", expiresAt: { $gt: now } },
                { status: "accepted", rideStatus: { $in: ["accepted", "onTheWay", "arrived", "started"] } },
            ];
        }
        const requests = await RideRequest.find(filter).sort({ createdAt: -1 }).limit(active ? 20 : 50).lean();
        const ids = requests.map((request) => request._id);
        const counts = ids.length
            ? await RideOffer.aggregate([{ $match: { requestId: { $in: ids }, status: { $in: ["pending", "accepted"] } } }, { $group: { _id: "$requestId", count: { $sum: 1 } } }])
            : [];
        const countOf = new Map(counts.map((row) => [String(row._id), row.count]));
        const drivers = await driversById(requests.map((request) => request.driverId).filter(Boolean));
        return res.status(200).json({
            success: true,
            requests: requests.map((request) => {
                const driver = request.driverId ? drivers.get(String(request.driverId)) : null;
                return toRequestView(request, {
                    now,
                    offersCount: countOf.get(String(request._id)) || 0,
                    driver: driver ? toDriverView(driver.profile, { owner: driver.user, now }) : null,
                });
            }),
        });
    } catch (error) {
        console.error("[Driver] My requests error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your rides." });
    }
}

/* --------------------------------------------------
   Driver: requests for me, my rides
-------------------------------------------------- */

export async function listRequestsForMe(req, res) {
    try {
        const now = new Date();
        const profile = await DriverProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return res.status(200).json({ success: true, profile: null, requests: [] });

        const candidates = await RideRequest.find(requestsForDriverFilter(profile, now)).sort({ createdAt: -1 }).limit(100).lean();
        // City rides now: near me only, when both positions are known (and mine is recent).
        const here = freshDriverPoint(profile, now);
        const requests = candidates.filter((request) => {
            if (request.directDriverId || request.kind !== "city" || request.when !== "now" || !here || request.pickup?.lat == null) return true;
            return distanceKm(here, request.pickup) <= LIMITS.nearbyKm;
        });

        const suspended = new Set((await getSuspendedUserIds()).map(String));
        const visible = requests.filter((request) => !suspended.has(String(request.clientId)));
        const [offers, clients] = await Promise.all([
            RideOffer.find({ requestId: { $in: visible.map((request) => request._id) }, driverId: profile._id }).lean(),
            User.find({ _id: { $in: visible.map((request) => request.clientId) } }).select("firstName lastName profileImage").lean(),
        ]);
        const offerOf = new Map(offers.map((offer) => [String(offer.requestId), offer]));
        const clientOf = new Map(clients.map((client) => [String(client._id), client]));
        const ratings = await clientRatings(clients.map((client) => client._id));

        return res.status(200).json({
            success: true,
            profile: {
                id: String(profile._id),
                online: isOnline(profile, now),
                hasLocation: profile.location?.lat != null,
                status: profile.status,
                serviceArea: profile.serviceArea,
                baseCity: profile.baseCity,
                acceptsParcels: profile.acceptsParcels !== false,
                parcelAlerts: profile.alerts?.parcels !== false,
                hasPricing: Boolean(profile.pricing?.perKm),
                pricing: { perKm: profile.pricing?.perKm ?? null, minimum: profile.pricing?.minimum || 0 },
            },
            requests: visible.map((request) => {
                const client = clientOf.get(String(request.clientId));
                const offer = offerOf.get(String(request._id));
                return {
                    ...toRequestView(request, { viewer: "driver", now, client: client && { ...client, rating: ratings.get(String(client._id)) || null }, myOffer: offer ? toOfferView(offer) : null }),
                    distanceFromMe: here && request.pickup?.lat != null ? distanceKm(here, request.pickup) : null,
                    // From my prices (only me): pre-fills my price, I can change it.
                    suggestedPrice: suggestRidePrice(profile.pricing, request, now),
                };
            }),
        });
    } catch (error) {
        console.error("[Driver] For me error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the ride requests." });
    }
}

export async function listMyDrivingRides(req, res) {
    try {
        const now = new Date();
        const active = req.query.scope !== "history";
        const filter = { driverUserId: req.user.userId, status: { $in: ["accepted", "cancelled"] } };
        if (active) Object.assign(filter, { status: "accepted", rideStatus: { $in: ["accepted", "onTheWay", "arrived", "started"] } });
        const rides = await RideRequest.find(filter).sort({ updatedAt: -1 }).limit(active ? 20 : 50).lean();
        const clients = await User.find({ _id: { $in: rides.map((ride) => ride.clientId) } }).select(OWNER_CONTACT_FIELDS).lean();
        const clientOf = new Map(clients.map((client) => [String(client._id), client]));
        return res.status(200).json({
            success: true,
            rides: rides.map((ride) => {
                const client = clientOf.get(String(ride.clientId));
                const live = ride.status === "accepted" && ride.rideStatus !== "completed";
                return toRequestView(ride, { viewer: "chosen", now, client, contact: live ? contactOf(client) : null });
            }),
        });
    } catch (error) {
        console.error("[Driver] Driving rides error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your rides." });
    }
}

/* --------------------------------------------------
   One request / ride
-------------------------------------------------- */

export async function getRideRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const request = await RideRequest.findById(req.params.id).lean();
        if (!request) return notFound(res);
        const userId = req.user.userId;

        // The client: every offer (pending / accepted), the chosen driver's phone once accepted.
        if (sameUser(request.clientId, userId)) {
            const offers = await RideOffer.find({ requestId: request._id, status: { $in: ["pending", "accepted", "declined"] } }).sort({ price: 1, createdAt: 1 }).lean();
            const drivers = await driversById(offers.map((offer) => offer.driverId));
            const ratings = await ratingsFor([...drivers.values()].map((driver) => driver.profile.userId));
            let contact = null;
            let chosenDriver = null;
            if (request.driverId) {
                const chosen = drivers.get(String(request.driverId)) || (await driversById([request.driverId])).get(String(request.driverId));
                if (chosen) {
                    chosenDriver = { ...toDriverView(chosen.profile, { owner: chosen.user, now, rating: ratings.get(String(chosen.profile.userId)) }), plate: chosen.profile.car?.plate || "" };
                    if (request.status === "accepted" && !["completed", "cancelled"].includes(request.rideStatus)) {
                        const owner = await User.findById(chosen.profile.userId).select(OWNER_CONTACT_FIELDS).lean();
                        contact = contactOf(owner);
                    }
                }
            }
            return res.status(200).json({
                success: true,
                request: toRequestView(request, {
                    viewer: "client",
                    live: liveLocationView(request, now),
                    now,
                    offers: offers
                        .filter((offer) => drivers.has(String(offer.driverId)))
                        .map((offer) => {
                            const driver = drivers.get(String(offer.driverId));
                            return toOfferView(offer, { driver, rating: ratings.get(String(driver.profile.userId)), now });
                        }),
                    driver: chosenDriver,
                    contact,
                }),
            });
        }

        // A driver.
        const profile = await DriverProfile.findOne({ userId }).lean();
        const isChosen = sameUser(request.driverUserId, userId);
        if (!profile || (!isChosen && !driverCanAnswer(profile, request))) return notFound(res);

        const client = await User.findById(request.clientId).select(OWNER_CONTACT_FIELDS).lean();
        const rating = client ? (await clientRatings([client._id])).get(String(client._id)) || null : null;
        if (isChosen) {
            const live = request.status === "accepted" && !["completed", "cancelled"].includes(request.rideStatus);
            return res.status(200).json({
                success: true,
                request: toRequestView(request, { viewer: "chosen", now, client: client && { ...client, rating }, contact: live ? contactOf(client) : null }),
            });
        }
        // Another driver: only while the request is open (or to see that it closed).
        const myOffer = await RideOffer.findOne({ requestId: request._id, driverId: profile._id }).lean();
        if (request.status !== "open" && !myOffer) return notFound(res);
        return res.status(200).json({
            success: true,
            request: {
                ...toRequestView(request, { viewer: "driver", now, client: client && { ...client, rating }, myOffer: myOffer ? toOfferView(myOffer) : null }),
                price: null,
                rideStatus: "",
                distanceFromMe: profile.location?.lat != null && request.pickup?.lat != null ? distanceKm(profile.location, request.pickup) : null,
                suggestedPrice: suggestRidePrice(profile.pricing, request, now),
            },
        });
    } catch (error) {
        console.error("[Driver] Request details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this ride." });
    }
}

/* --------------------------------------------------
   Offers
-------------------------------------------------- */

export async function sendOffer(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const { data, errors } = buildOffer(req.body || {});
        if (Object.keys(errors).length) return badRequest(res, errors);

        const [request, profile] = await Promise.all([RideRequest.findById(req.params.id).lean(), DriverProfile.findOne({ userId: req.user.userId }).lean()]);
        if (!profile) return res.status(400).json({ success: false, code: "NO_PROFILE", message: "Publish your driver profile to send prices." });
        if (!request || !driverCanAnswer(profile, request)) return notFound(res);
        if (!isWaiting(request, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed." });

        const existing = await RideOffer.findOne({ requestId: request._id, driverId: profile._id });
        if (existing && existing.status === "declined") return res.status(409).json({ success: false, code: "DECLINED", message: "The client declined your price." });

        const offer = existing || new RideOffer({ requestId: request._id, driverId: profile._id, driverUserId: profile.userId });
        offer.set({ ...data, status: "pending" });
        await offer.save();

        // Going online when answering keeps the driver visible.
        DriverProfile.updateOne({ _id: profile._id }, { $set: { lastSeenAt: now } }).catch(() => {});
        notifyNewOffer({ io: ioOf(req), request, offer, driverName: profile.firstName });
        return res.status(existing ? 200 : 201).json({ success: true, offer: toOfferView(offer.toObject()) });
    } catch (error) {
        console.error("[Driver] Offer error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your price." });
    }
}

export async function withdrawOffer(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const offer = await RideOffer.findOneAndUpdate(
            { requestId: req.params.id, driverUserId: req.user.userId, status: "pending" },
            { $set: { status: "withdrawn", answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!offer) return res.status(404).json({ success: false, message: "No price to withdraw." });
        const request = await RideRequest.findById(req.params.id).select("clientId").lean();
        if (request) emitUpdate(ioOf(req), [request.clientId], { type: "offer:withdrawn", requestId: String(req.params.id) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Withdraw error:", error);
        return res.status(500).json({ success: false, message: "Unable to withdraw your price." });
    }
}

export async function acceptOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return notFound(res);
        const now = new Date();
        const request = await RideRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.clientId, req.user.userId)) return notFound(res);
        if (!isWaiting(request, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed: ask again for a taxi." });

        const offer = await RideOffer.findOne({ _id: req.params.offerId, requestId: request._id, status: "pending" }).lean();
        if (!offer) return res.status(409).json({ success: false, code: "OFFER_GONE", message: "This price is no longer available." });
        if (await isPublisherSuspended(offer.driverUserId)) return res.status(409).json({ success: false, code: "OFFER_GONE", message: "This driver is no longer available." });

        // Only one accept wins (two clicks, two tabs).
        const accepted = await RideRequest.findOneAndUpdate(
            { _id: request._id, status: "open" },
            {
                $set: {
                    status: "accepted",
                    acceptedOfferId: offer._id,
                    driverId: offer.driverId,
                    driverUserId: offer.driverUserId,
                    price: offer.price,
                    rideStatus: "accepted",
                    "statusTimes.accepted": now,
                },
            },
            { returnDocument: "after" }
        ).lean();
        if (!accepted) return res.status(409).json({ success: false, code: "CLOSED", message: "This request is closed." });

        await RideOffer.updateOne({ _id: offer._id }, { $set: { status: "accepted", answeredAt: now } });
        const others = await RideOffer.find({ requestId: request._id, _id: { $ne: offer._id }, status: "pending" }).select("driverUserId").lean();
        await RideOffer.updateMany({ requestId: request._id, _id: { $ne: offer._id }, status: "pending" }, { $set: { status: "expired", answeredAt: now } });

        notifyOfferAccepted({ io: ioOf(req), request: accepted, offer, otherDriverUserIds: others.map((other) => other.driverUserId) });
        return res.status(200).json({ success: true, requestId: String(accepted._id) });
    } catch (error) {
        console.error("[Driver] Accept error:", error);
        return res.status(500).json({ success: false, message: "Unable to accept this price." });
    }
}

export async function declineOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return notFound(res);
        const request = await RideRequest.findById(req.params.id).select("clientId status").lean();
        if (!request || !sameUser(request.clientId, req.user.userId)) return notFound(res);
        const offer = await RideOffer.findOneAndUpdate(
            { _id: req.params.offerId, requestId: request._id, status: "pending" },
            { $set: { status: "declined", answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!offer) return res.status(404).json({ success: false, message: "This price is no longer available." });
        notifyOfferDeclined({ io: ioOf(req), request, offer });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Decline error:", error);
        return res.status(500).json({ success: false, message: "Unable to decline this price." });
    }
}

/* --------------------------------------------------
   Ride progress, cancel, review
-------------------------------------------------- */

export async function setRideStatus(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const next = String(req.body?.status || "");
        const request = await RideRequest.findById(req.params.id).lean();
        if (!request || !sameUser(request.driverUserId, req.user.userId) || request.status !== "accepted") return notFound(res);
        if (!(RIDE_NEXT[request.rideStatus] || []).includes(next)) {
            return res.status(400).json({ success: false, message: "This step is not possible now." });
        }
        const now = new Date();
        const updated = await RideRequest.findOneAndUpdate(
            { _id: request._id, rideStatus: request.rideStatus },
            { $set: { rideStatus: next, [`statusTimes.${next}`]: now } },
            { returnDocument: "after" }
        ).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The ride changed, refresh the page." });
        if (next === "completed") await DriverProfile.updateOne({ _id: request.driverId }, { $inc: { completedRides: 1 } });
        notifyRideStatus({ io: ioOf(req), request: updated });
        return res.status(200).json({ success: true, rideStatus: next });
    } catch (error) {
        console.error("[Driver] Status error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the ride." });
    }
}

export async function cancelRideRequest(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const request = await RideRequest.findById(req.params.id).lean();
        if (!request) return notFound(res);
        const isClient = sameUser(request.clientId, req.user.userId);
        const isDriver = sameUser(request.driverUserId, req.user.userId);
        if (!isClient && !isDriver) return notFound(res);

        const status = effectiveStatus(request, now);
        const cancellable = status === "open" || (status === "accepted" && ["accepted", "onTheWay", "arrived"].includes(request.rideStatus));
        if (!cancellable || (isDriver && status !== "accepted")) {
            return res.status(400).json({ success: false, message: "This ride cannot be cancelled now." });
        }

        const by = isClient ? "client" : "driver";
        const update = { status: "cancelled", cancelledBy: by, cancelReason: readCancelReason(req.body?.reason), [`statusTimes.cancelled`]: now };
        if (status === "accepted") update.rideStatus = "cancelled";
        const updated = await RideRequest.findOneAndUpdate({ _id: request._id, status: request.status, rideStatus: request.rideStatus }, { $set: update }, { returnDocument: "after" }).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The ride changed, refresh the page." });

        const pending = await RideOffer.find({ requestId: request._id, status: "pending" }).select("driverUserId").lean();
        await RideOffer.updateMany({ requestId: request._id, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        notifyCancelled({ io: ioOf(req), request: updated, by, others: pending.map((offer) => offer.driverUserId) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Cancel error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel." });
    }
}

export async function reviewRide(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const request = await RideRequest.findById(req.params.id).lean();
        if (!request || request.rideStatus !== "completed") return res.status(400).json({ success: false, message: "You can rate after the ride." });
        const target = rideTarget(request, req.user.userId);
        if (!target) return notFound(res);
        if (request[target.flag]) return res.status(409).json({ success: false, message: "You already rated this ride." });
        const { data, errors } = buildReviewInput(req.body || {}, { service: "driver", kind: "deal", role: target.role });
        if (Object.keys(errors).length) return badRequest(res, errors);

        const review = await saveDealReview({ service: "driver", subject: { type: "ride", id: request._id, title: target.title, link: target.link }, reviewer: req.user.userId, reviewedUser: target.reviewedUser, role: target.role, data });
        await RideRequest.updateOne({ _id: request._id }, { $set: { [target.flag]: true } });
        notifyNewReview({ io: ioOf(req), review, path: "/driver/reviews" });
        return res.status(201).json({ success: true });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already rated this ride." });
        console.error("[Driver] Review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your rating." });
    }
}

/* --------------------------------------------------
   Live position of the chosen driver
-------------------------------------------------- */

/** Distance (m) from the driver to the pickup when the client should be told, or null. */
export function nearPickupMeters(request, point) {
    if (!["accepted", "onTheWay"].includes(request?.rideStatus) || request.nearAlertAt) return null;
    const distance = distanceKm(point, request.pickup);
    if (distance === null) return null;
    const meters = distance * 1000;
    return meters <= LIMITS.nearAlertMeters ? meters : null;
}

/** Once per ride: "your taxi is less than 500 m away" (the update is atomic). */
async function alertIfNear(io, request, point, now) {
    const meters = nearPickupMeters(request, point);
    if (meters === null) return;
    const result = await RideRequest.updateOne({ _id: request._id, nearAlertAt: null }, { $set: { nearAlertAt: now } });
    if (result?.modifiedCount === 0) return;
    notifyDriverNear({ io, request, meters: Math.round(meters) });
}

/** PATCH /requests/:id/location { lat, lng, heading }  — the chosen driver, during the ride. */
export async function updateRideLocation(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const point = cleanPoint(req.body);
        if (!point) return res.status(400).json({ success: false, message: "Invalid position." });
        const heading = Number(req.body?.heading);
        const now = new Date();
        const location = { ...point, heading: Number.isFinite(heading) ? Math.round(heading) % 360 : null, at: now };

        const request = await RideRequest.findOneAndUpdate(
            { _id: req.params.id, driverUserId: req.user.userId, status: "accepted", rideStatus: { $in: LIVE_STEPS } },
            { $set: { driverLocation: location } },
            { returnDocument: "after" }
        ).lean();
        if (!request) return res.status(409).json({ success: false, code: "NOT_LIVE", message: "This ride is not going on." });

        // The driver is on a ride: keep him seen (and his position for nearby requests).
        DriverProfile.updateOne({ userId: req.user.userId }, { $set: { lastSeenAt: now, location: point, locationUpdatedAt: now } }).catch(() => {});
        emitUpdate(ioOf(req), [request.clientId], { type: "ride:location", requestId: String(request._id), live: liveLocationView(request, now) });
        await alertIfNear(ioOf(req), request, point, now);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Location error:", error);
        return res.status(500).json({ success: false, message: "Unable to share your position." });
    }
}

/* --------------------------------------------------
   Scheduled ride: the chosen driver confirms ahead
-------------------------------------------------- */

/** POST /requests/:id/confirm — the chosen driver: "I will be there". The client is told. */
export async function confirmScheduledRide(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const confirmed = await RideRequest.findOneAndUpdate(
            { _id: req.params.id, driverUserId: req.user.userId, when: "scheduled", status: "accepted", rideStatus: "accepted", driverConfirmedAt: null },
            { $set: { driverConfirmedAt: now } },
            { returnDocument: "after" }
        ).lean();
        if (!confirmed) {
            const request = await RideRequest.findById(req.params.id).select("driverUserId driverConfirmedAt").lean();
            if (!request || !sameUser(request.driverUserId, req.user.userId)) return notFound(res);
            if (request.driverConfirmedAt) return res.status(200).json({ success: true, confirmedAt: request.driverConfirmedAt });
            return res.status(409).json({ success: false, message: "This ride cannot be confirmed now." });
        }
        notifyRideConfirmed({ io: ioOf(req), request: confirmed });
        return res.status(200).json({ success: true, confirmedAt: confirmed.driverConfirmedAt });
    } catch (error) {
        console.error("[Driver] Confirm error:", error);
        return res.status(500).json({ success: false, message: "Unable to confirm this ride." });
    }
}
