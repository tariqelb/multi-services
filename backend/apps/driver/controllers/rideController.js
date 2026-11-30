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
//
// Who receives a request: active drivers of the pickup city
//   - inside the city: drivers working in the city; "now": online ones, within
//     5 km of the pickup when both positions are known;
//   - to another city: drivers working to other cities (going to that city,
//     or to any city when they listed none); "now": online ones.
// Phone numbers are shared only between the client and the chosen driver.

import DriverProfile from "../models/DriverProfile.js";
import DriverReview from "../models/DriverReview.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { getSuspendedUserIds, isPublisherSuspended } from "../../main/services/accountStatus.js";
import { LIMITS, RIDE_NEXT } from "../utils/driverOptions.js";
import { buildOffer, buildReview, buildRideRequest, readCancelReason, requestExpiry } from "../utils/driverValidation.js";
import { cityRegex, distanceKm, sameCity } from "../utils/geo.js";
import { isId, isOnline, ratingsFor, sameUser, toDriverView } from "./driverProfileController.js";
import {
    emitUpdate,
    notifyCancelled,
    notifyNewOffer,
    notifyNewRequest,
    notifyOfferAccepted,
    notifyOfferDeclined,
    notifyRideStatus,
} from "../services/rideNotifier.js";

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

/** MongoDB filter of the drivers who should receive a request. */
export function driversForRequestFilter(request, now = new Date()) {
    const filter = { status: "active", userId: { $ne: request.clientId }, baseCity: cityRegex(request.pickup.city) };
    if (request.directDriverId) return { ...filter, _id: request.directDriverId };

    if (request.kind === "intercity") {
        filter.serviceArea = { $in: ["intercity", "both"] };
        filter.$or = [{ intercityCities: cityRegex(request.destination.city) }, { intercityCities: { $size: 0 } }];
    } else {
        filter.serviceArea = { $in: ["city", "both"] };
    }
    if (request.when === "now") {
        filter.online = true;
        filter.lastSeenAt = { $gte: new Date(now.getTime() - LIMITS.onlineStaleHours * 3600000) };
    }
    return filter;
}

/** City rides now: keep drivers near the pickup when both positions are known. */
export function nearbyDrivers(request, drivers = []) {
    const pickup = request.pickup?.lat != null ? request.pickup : null;
    if (request.kind !== "city" || request.when !== "now" || !pickup || request.directDriverId) return drivers;
    return drivers.filter((driver) => {
        const distance = distanceKm(pickup, driver.location?.lat != null ? driver.location : null);
        return distance === null || distance <= LIMITS.nearbyKm;
    });
}

/** Can this driver answer this request? (pure; same rules as the filter above, without "online") */
export function driverCanAnswer(profile, request) {
    if (!profile || profile.status !== "active" || !request) return false;
    if (sameUser(profile.userId, request.clientId)) return false;
    if (request.directDriverId) return String(request.directDriverId) === String(profile._id);
    if (!sameCity(profile.baseCity, request.pickup?.city)) return false;
    if (request.kind === "intercity") {
        if (!["intercity", "both"].includes(profile.serviceArea)) return false;
        const cities = profile.intercityCities || [];
        return !cities.length || cities.some((city) => sameCity(city, request.destination?.city));
    }
    return ["city", "both"].includes(profile.serviceArea);
}

/** Open requests a driver may see in "Requests for me" (MongoDB filter). */
export function requestsForDriverFilter(profile, now = new Date()) {
    const kinds = [];
    if (["city", "both"].includes(profile.serviceArea)) kinds.push({ kind: "city" });
    if (["intercity", "both"].includes(profile.serviceArea)) {
        const cities = profile.intercityCities || [];
        kinds.push(cities.length ? { kind: "intercity", "destination.city": { $in: cities.map(cityRegex) } } : { kind: "intercity" });
    }
    return {
        status: "open",
        expiresAt: { $gt: now },
        clientId: { $ne: profile.userId },
        $or: [
            { directDriverId: profile._id },
            { directDriverId: null, "pickup.city": cityRegex(profile.baseCity), $or: kinds.length ? kinds : [{ _id: null }] },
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
export function toRequestView(request, { viewer = "client", now = new Date(), client = null, offers = null, myOffer = null, driver = null, contact = null, offersCount = null } = {}) {
    const mine = viewer === "client";
    const chosen = viewer === "chosen";
    return {
        id: String(request._id),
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
        client: client ? { id: String(client._id), name: shortName(client), profileImage: client.profileImage || "", rating: client.rating || null } : null,
        ...(offers ? { offers } : {}),
        ...(offersCount !== null ? { offersCount } : {}),
        ...(myOffer ? { myOffer } : {}),
        ...(driver ? { driver } : {}),
        ...(contact ? { contact } : {}),
    };
}

/** Driver profiles + accounts by profile id. */
async function driversById(ids) {
    const profiles = await DriverProfile.find({ _id: { $in: ids } }).lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("firstName lastName profileImage").lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    return new Map(profiles.map((profile) => [String(profile._id), { profile, user: userOf.get(String(profile.userId)) }]));
}

async function clientRatings(userIds) {
    const rows = await DriverReview.aggregate([
        { $match: { reviewedUser: { $in: userIds }, role: "client" } },
        { $group: { _id: "$reviewedUser", average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), { average: Math.round(row.average * 10) / 10, count: row.count }]));
}

/* --------------------------------------------------
   Client: ask for a taxi
-------------------------------------------------- */

/** Find the drivers of a request, save them on it and notify them. */
export async function dispatchRequest(request, io, now = new Date()) {
    const suspended = await getSuspendedUserIds();
    const filter = driversForRequestFilter(request, now);
    if (suspended.length) filter.userId = { $ne: request.clientId, $nin: suspended };
    const candidates = await DriverProfile.find(filter).select("userId location online lastSeenAt").limit(MAX_RECIPIENTS).lean();
    const drivers = nearbyDrivers(request, candidates);
    await RideRequest.updateOne({ _id: request._id }, { $set: { notifiedDrivers: drivers.map((driver) => driver._id) } });
    notifyNewRequest({ io, request, drivers });
    return drivers.length;
}

export async function createRideRequest(req, res) {
    try {
        const now = new Date();
        const { data, errors } = buildRideRequest(req.body || {}, now);
        if (Object.keys(errors).length) return badRequest(res, errors);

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
        // City rides now: near me only, when both positions are known.
        const here = profile.location?.lat != null ? profile.location : null;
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
            profile: { id: String(profile._id), online: isOnline(profile, now), hasLocation: profile.location?.lat != null, status: profile.status, serviceArea: profile.serviceArea, baseCity: profile.baseCity },
            requests: visible.map((request) => {
                const client = clientOf.get(String(request.clientId));
                const offer = offerOf.get(String(request._id));
                return {
                    ...toRequestView(request, { viewer: "driver", now, client: client && { ...client, rating: ratings.get(String(client._id)) || null }, myOffer: offer ? toOfferView(offer) : null }),
                    distanceFromMe: here && request.pickup?.lat != null ? distanceKm(here, request.pickup) : null,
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
            { new: true }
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
            { new: true }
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
            { new: true }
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
            { new: true }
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
        const updated = await RideRequest.findOneAndUpdate({ _id: request._id, status: request.status, rideStatus: request.rideStatus }, { $set: update }, { new: true }).lean();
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
        const { data, errors } = buildReview(req.body || {});
        if (Object.keys(errors).length) return badRequest(res, errors);
        const request = await RideRequest.findById(req.params.id).lean();
        if (!request || request.rideStatus !== "completed") return res.status(400).json({ success: false, message: "You can rate after the ride." });

        const isClient = sameUser(request.clientId, req.user.userId);
        const isDriver = sameUser(request.driverUserId, req.user.userId);
        if (!isClient && !isDriver) return notFound(res);
        if ((isClient && request.clientRated) || (isDriver && request.driverRated)) return res.status(409).json({ success: false, message: "You already rated this ride." });

        await DriverReview.create({
            rideId: request._id,
            reviewer: req.user.userId,
            reviewedUser: isClient ? request.driverUserId : request.clientId,
            role: isClient ? "driver" : "client",
            ...data,
        });
        await RideRequest.updateOne({ _id: request._id }, { $set: isClient ? { clientRated: true } : { driverRated: true } });
        return res.status(201).json({ success: true });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already rated this ride." });
        console.error("[Driver] Review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your rating." });
    }
}
