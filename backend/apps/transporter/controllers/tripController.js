// backend/apps/transporter/controllers/tripController.js
//
// Return trips: a transporter with free space on a trip between cities (often
// the way back, empty) posts it; clients going that way book a part of it or
// call him. An accepted booking becomes a normal transport job
// (/transporter/requests/:id: steps, chat, phone, "Verified" review).
//
//   GET    /api/transporter/trips?from&to&date&around&vehicleType&category&minKg&sort&page   upcoming trips (public)
//   GET    /api/transporter/trips/mine?tab=active|past        my trips (transporter)
//   GET    /api/transporter/trips/bookings                    my bookings (client)
//   GET    /api/transporter/trips/alerts                      my route alerts
//   POST   /api/transporter/trips/alerts                      { fromCity, toCity }
//   PATCH  /api/transporter/trips/alerts/:alertId             { active }
//   DELETE /api/transporter/trips/alerts/:alertId
//   POST   /api/transporter/trips                             post a trip
//   GET    /api/transporter/trips/:id                         a trip (owner: bookings; client: his booking)
//   PUT    /api/transporter/trips/:id                         change it (cities stay once booked)
//   POST   /api/transporter/trips/:id/status                  { status: cancelled | full | open }
//   POST   /api/transporter/trips/:id/repost                  { departureAt } same trip on another date
//   POST   /api/transporter/trips/:id/contact                 { channel } counts a call / WhatsApp click
//   POST   /api/transporter/trips/:id/book                    client: ask for a place
//   POST   /api/transporter/trips/bookings/:bookingId/accept  { price, answer }  transporter
//   POST   /api/transporter/trips/bookings/:bookingId/refuse  { answer }  transporter
//   POST   /api/transporter/trips/bookings/:bookingId/cancel  client, while pending

import TransporterProfile from "../models/TransporterProfile.js";
import TransportRequest from "../models/TransportRequest.js";
import TransportTrip from "../models/TransportTrip.js";
import TripAlert from "../models/TripAlert.js";
import TripBooking from "../models/TripBooking.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isPublisherSuspended } from "../../main/services/accountStatus.js";
import { areaCondition } from "../../main/utils/places.js";
import { LIMITS, TRANSPORT_SERVICES, TRIP_LIMITS, VEHICLE_TYPES } from "../utils/transportOptions.js";
import {
    bookable,
    bookedShare,
    buildBooking,
    buildTrip,
    buildTripAlert,
    currentAmount,
    estimatePrice,
    kgLeft,
    lastCallOn,
    routeMatches,
    routeOf,
    tripEnd,
    tripStatus,
} from "../utils/tripValidation.js";
import { isId, ratingsFor, sameUser, toTransporterView } from "./transporterProfileController.js";
import { matchTrip } from "../services/tripService.js";
import { notifyBookingAnswered, notifyBookingWithdrawn, notifyNewBooking, notifyTripClients } from "../services/tripNotifier.js";

const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Trip not found." });
const ioOf = (req) => req.app?.get?.("io");
const shortName = (user) => (user ? [user.firstName, user.lastName ? `${String(user.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "");

/* --------------------------------------------------
   Views
-------------------------------------------------- */

export function toBookingView(booking, { client = null, trip = null } = {}) {
    return {
        id: String(booking._id),
        tripId: String(booking.tripId),
        fromCity: booking.fromCity,
        toCity: booking.toCity,
        pickupAddress: booking.pickupAddress || "",
        destinationAddress: booking.destinationAddress || "",
        door: Boolean(booking.door),
        category: booking.category,
        description: booking.description || "",
        weightKg: booking.weightKg ?? null,
        items: booking.items ?? null,
        loadSize: booking.loadSize,
        price: booking.price ?? null,
        message: booking.message || "",
        status: booking.status,
        answer: booking.answer || "",
        answeredAt: booking.answeredAt,
        requestId: booking.requestId ? String(booking.requestId) : null,
        createdAt: booking.createdAt,
        ...(client ? { client } : {}),
        ...(trip ? { trip } : {}),
    };
}

export function toTripView(trip, { now = new Date(), viewerId = null, transporter = null, contact = null, myBooking = null, bookings = null, pendingBookings = null } = {}) {
    const isOwner = sameUser(trip.transporterUserId, viewerId);
    const price = trip.price || { mode: "agree" };
    return {
        id: String(trip._id),
        transporterId: String(trip.transporterId),
        fromCity: trip.fromCity,
        toCity: trip.toCity,
        stops: trip.stops || [],
        route: trip.route?.length ? trip.route : routeOf(trip),
        departureAt: trip.departureAt,
        flexibleDays: trip.flexibleDays || 0,
        repeatWeekly: Boolean(trip.repeatWeekly),
        vehicleType: trip.vehicleType,
        features: trip.features || [],
        capacityKg: trip.capacityKg ?? null,
        kgLeft: kgLeft(trip),
        volumeM3: trip.volumeM3 ?? null,
        space: trip.space,
        bookedShare: bookedShare(trip),
        goods: trip.goods || [],
        refused: trip.refused || "",
        price: { mode: price.mode || "agree", amount: price.amount ?? null, lastCall: price.lastCall ?? null, current: currentAmount(trip, now), lastCallOn: lastCallOn(trip, now) },
        pickup: trip.pickup,
        doorFee: trip.doorFee ?? null,
        note: trip.note || "",
        status: tripStatus(trip, now),
        bookable: bookable(trip, now),
        isOwner,
        acceptedCount: trip.accepted || 0,
        createdAt: trip.createdAt,
        ...(isOwner
            ? { stats: { views: trip.views || 0, contacts: trip.contacts || 0, bookings: trip.bookings || 0, accepted: trip.accepted || 0, alerted: trip.alerted || 0, pending: pendingBookings ?? 0 }, bookedKg: trip.bookedKg || 0 }
            : {}),
        ...(transporter ? { transporter } : {}),
        ...(contact ? { contact } : {}),
        ...(myBooking !== null ? { myBooking } : {}),
        ...(bookings ? { bookings } : {}),
    };
}

/** Map(profileId -> transporter view) of active profiles. */
async function transporterViews(profileIds, now) {
    const profiles = await TransporterProfile.find({ _id: { $in: profileIds }, status: "active" }).lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage").lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    const ratings = await ratingsFor(profiles.map((profile) => profile.userId));
    return new Map(profiles.map((profile) => [String(profile._id), toTransporterView(profile, { owner: userOf.get(String(profile.userId)), now, rating: ratings.get(String(profile.userId)) })]));
}

const publicContact = (profile, owner) => {
    const contact = contactFromOwner(owner);
    return {
        phone: profile?.contactPreference === "whatsapp" ? "" : contact.phone || "",
        whatsappNumber: profile?.contactPreference === "call" ? "" : contact.whatsappNumber || "",
    };
};

/* --------------------------------------------------
   Public list
-------------------------------------------------- */

const DAY = 86400000;

/** MongoDB part of the list filter (pure, tested); the route order and dates are checked by tripMatchesQuery. */
export function tripListFilter(query = {}, now = new Date()) {
    const filter = { status: { $in: ["open", "full"] }, departureAt: { $gt: new Date(now.getTime() - (TRIP_LIMITS.maxFlexibleDays + 1) * DAY) } };
    const and = [];
    const from = String(query.from || "").trim().slice(0, 60);
    const to = String(query.to || "").trim().slice(0, 60);
    if (from) and.push({ route: areaCondition(from) });
    if (to) and.push({ route: areaCondition(to) });
    if (and.length) filter.$and = and;
    const types = String(query.vehicleType || "").split(",").filter((type) => VEHICLE_TYPES.includes(type));
    if (types.length) filter.vehicleType = { $in: types };
    if (TRANSPORT_SERVICES.includes(query.category)) filter.$or = [{ goods: { $size: 0 } }, { goods: { $in: [query.category, "other"] } }];
    if (query.available === "true" || query.available === "1") filter.status = "open";
    return filter;
}

/** The rest of the list filter (pure, tested): route order, the day asked (± around + the trip's flexibility), free kg, not past. */
export function tripMatchesQuery(trip, query = {}, now = new Date()) {
    if (tripEnd(trip).getTime() + 12 * 3600000 <= now.getTime()) return false;
    const route = trip.route?.length ? trip.route : routeOf(trip);
    if (!routeMatches(route, String(query.from || "").trim(), String(query.to || "").trim())) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.date || ""))) {
        const around = Math.max(0, Math.min(TRIP_LIMITS.maxFlexibleDays, Number.parseInt(query.around, 10) || 0));
        const day = new Date(`${query.date}T12:00:00Z`).getTime();
        const leaves = new Date(trip.departureAt).getTime();
        if (Math.abs(leaves - day) > (around + (trip.flexibleDays || 0)) * DAY + 14 * 3600000) return false;
    }
    const minKg = Number(query.minKg);
    if (Number.isFinite(minKg) && minKg > 0 && trip.capacityKg && kgLeft(trip) < minKg) return false;
    return true;
}

const TRIP_SORTS = {
    date: (a, b) => new Date(a.departureAt) - new Date(b.departureAt),
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    space: (a, b) => (kgLeft(b) ?? 0) - (kgLeft(a) ?? 0),
};

export async function listTrips(req, res) {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const filter = await hideSuspended(tripListFilter(req.query, now), "transporterUserId");
        const rows = await TransportTrip.find(filter).sort({ departureAt: 1 }).limit(500).lean();
        const matching = rows.filter((trip) => tripMatchesQuery(trip, req.query, now)).sort(TRIP_SORTS[req.query.sort] || TRIP_SORTS.date);
        const transporters = await transporterViews([...new Set(matching.map((trip) => String(trip.transporterId)))], now);
        const visible = matching.filter((trip) => transporters.has(String(trip.transporterId)));
        const items = visible.slice((page - 1) * limit, page * limit);
        return res.status(200).json({
            success: true,
            trips: items.map((trip) => toTripView(trip, { now, viewerId: req.user?.userId, transporter: transporters.get(String(trip.transporterId)) })),
            pagination: { page, limit, total: visible.length, totalPages: Math.max(1, Math.ceil(visible.length / limit)) },
        });
    } catch (error) {
        console.error("[Transporter] Trips error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the trips." });
    }
}

/** Trips of one transporter (his page: "Return trips" tab). */
export async function listTransporterTrips(req, res) {
    try {
        if (!isId(req.params.transporterId)) return res.status(200).json({ success: true, trips: [] });
        const now = new Date();
        const rows = await TransportTrip.find({ transporterId: req.params.transporterId, status: { $in: ["open", "full"] } }).sort({ departureAt: 1 }).limit(50).lean();
        return res.status(200).json({ success: true, trips: rows.filter((trip) => tripMatchesQuery(trip, {}, now)).map((trip) => toTripView(trip, { now, viewerId: req.user?.userId })) });
    } catch (error) {
        console.error("[Transporter] Transporter trips error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the trips." });
    }
}

/* --------------------------------------------------
   Mine
-------------------------------------------------- */

export async function listMyTrips(req, res) {
    try {
        const now = new Date();
        const past = req.query.tab === "past";
        const rows = await TransportTrip.find({ transporterUserId: req.user.userId }).sort({ departureAt: past ? -1 : 1 }).limit(100).lean();
        const trips = rows.filter((trip) => {
            const status = tripStatus(trip, now);
            const active = ["open", "full", "hidden"].includes(status);
            return past ? !active : active;
        });
        const pending = await TripBooking.aggregate([{ $match: { tripId: { $in: trips.map((trip) => trip._id) }, status: "pending" } }, { $group: { _id: "$tripId", count: { $sum: 1 } } }]);
        const pendingOf = new Map(pending.map((row) => [String(row._id), row.count]));
        return res.status(200).json({ success: true, trips: trips.map((trip) => toTripView(trip, { now, viewerId: req.user.userId, pendingBookings: pendingOf.get(String(trip._id)) || 0 })) });
    } catch (error) {
        console.error("[Transporter] My trips error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your trips." });
    }
}

export async function listMyBookings(req, res) {
    try {
        const now = new Date();
        const bookings = await TripBooking.find({ clientId: req.user.userId }).sort({ createdAt: -1 }).limit(100).lean();
        const trips = await TransportTrip.find({ _id: { $in: bookings.map((booking) => booking.tripId) } }).lean();
        const tripOf = new Map(trips.map((trip) => [String(trip._id), trip]));
        const transporters = await transporterViews([...new Set(trips.map((trip) => String(trip.transporterId)))], now);
        return res.status(200).json({
            success: true,
            bookings: bookings
                .filter((booking) => tripOf.has(String(booking.tripId)))
                .map((booking) => {
                    const trip = tripOf.get(String(booking.tripId));
                    return toBookingView(booking, { trip: toTripView(trip, { now, viewerId: req.user.userId, transporter: transporters.get(String(trip.transporterId)) || null }) });
                }),
        });
    } catch (error) {
        console.error("[Transporter] My bookings error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your bookings." });
    }
}

/* --------------------------------------------------
   Post, change, close
-------------------------------------------------- */

async function activeProfile(userId) {
    const profile = await TransporterProfile.findOne({ userId }).lean();
    if (!profile || profile.status !== "active") return null;
    if (!["intercity", "both"].includes(profile.serviceArea)) return { ...profile, cityOnly: true };
    return profile;
}

export async function createTrip(req, res) {
    try {
        const now = new Date();
        const profile = await activeProfile(req.user.userId);
        if (!profile) return res.status(400).json({ success: false, code: "NO_PROFILE", message: "Publish your transporter profile to post a trip." });
        const { data, errors } = buildTrip(req.body || {}, now, profile);
        if (Object.keys(errors).length) return badRequest(res, errors);
        const open = await TransportTrip.countDocuments({ transporterUserId: req.user.userId, status: { $in: ["open", "full"] }, departureAt: { $gt: new Date(now.getTime() - TRIP_LIMITS.maxFlexibleDays * DAY) } });
        if (open >= TRIP_LIMITS.maxOpenTrips) return res.status(429).json({ success: false, message: `You already have ${TRIP_LIMITS.maxOpenTrips} trips on: close some first.` });

        const trip = await TransportTrip.create({
            ...data,
            transporterId: profile._id,
            transporterUserId: profile.userId,
            vehicleType: profile.vehicle?.type || "van",
            features: profile.vehicle?.features || [],
        });
        const reached = await matchTrip(trip.toObject(), { io: ioOf(req), now }).catch((error) => {
            console.error("[Transporter] Trip match:", error.message);
            return { requests: 0, alerts: 0 };
        });
        return res.status(201).json({ success: true, trip: toTripView(trip.toObject(), { now, viewerId: req.user.userId }), reached, cityOnly: Boolean(profile.cityOnly) });
    } catch (error) {
        console.error("[Transporter] Trip create error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your trip." });
    }
}

export async function updateTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const trip = await TransportTrip.findById(req.params.id);
        if (!trip || !sameUser(trip.transporterUserId, req.user.userId)) return notFound(res);
        if (!["open", "full"].includes(tripStatus(trip, now))) return res.status(400).json({ success: false, message: "This trip can no longer be changed." });
        const profile = await TransporterProfile.findById(trip.transporterId).lean();
        const { data, errors } = buildTrip({ ...trip.toObject(), ...req.body }, now, profile);
        const booked = await TripBooking.find({ tripId: trip._id, status: { $in: ["pending", "accepted"] } }).select("clientId status").lean();
        if (booked.length) {
            // Clients booked this route: the cities stay.
            Object.assign(data, { fromCity: trip.fromCity, toCity: trip.toCity, stops: trip.stops, route: trip.route });
            delete errors.fromCity;
            delete errors.toCity;
        }
        if (data.capacityKg !== null && trip.bookedKg && data.capacityKg < trip.bookedKg) errors.capacityKg = `${trip.bookedKg} kg are already booked.`;
        if (Object.keys(errors).length) return badRequest(res, errors);

        const changedDate = new Date(data.departureAt).getTime() !== new Date(trip.departureAt).getTime();
        trip.set(data);
        if (trip.status === "full" && trip.capacityKg && trip.bookedKg < trip.capacityKg) trip.status = "open";
        await trip.save();
        if (changedDate && booked.length) {
            notifyTripClients({ io: ioOf(req), trip, userIds: booked.map((item) => item.clientId) });
            await TransportRequest.updateMany({ tripId: trip._id, status: "accepted", jobStatus: "accepted" }, { $set: { scheduledAt: trip.departureAt, reminderSentAt: null } });
        }
        return res.status(200).json({ success: true, trip: toTripView(trip.toObject(), { now, viewerId: req.user.userId }) });
    } catch (error) {
        console.error("[Transporter] Trip update error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your trip." });
    }
}

// cancelled: the trip does not happen; full: no more space (stops the bookings); open: space again.
const TRIP_MOVES = { cancelled: ["open", "full"], full: ["open"], open: ["full"] };

export async function setTripStatus(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const next = String(req.body?.status || "");
        const trip = await TransportTrip.findById(req.params.id).lean();
        if (!trip || !sameUser(trip.transporterUserId, req.user.userId)) return notFound(res);
        if (!(TRIP_MOVES[next] || []).includes(tripStatus(trip, now))) return res.status(400).json({ success: false, message: "This step is not possible now." });
        if (next === "open" && trip.capacityKg && trip.bookedKg >= trip.capacityKg) return res.status(400).json({ success: false, message: "All the space is booked: add free kg first." });
        const updated = await TransportTrip.findOneAndUpdate({ _id: trip._id, status: trip.status }, { $set: { status: next, ...(next === "cancelled" ? { repeatWeekly: false } : {}) } }, { returnDocument: "after" }).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The trip changed, refresh the page." });

        if (next === "cancelled") {
            const bookings = await TripBooking.find({ tripId: trip._id, status: { $in: ["pending", "accepted"] } }).lean();
            await TripBooking.updateMany({ tripId: trip._id, status: "pending" }, { $set: { status: "refused", answer: "Trip cancelled", answeredAt: now } });
            // Accepted ones not started yet: their jobs are cancelled by the transporter.
            const jobs = bookings.filter((booking) => booking.status === "accepted" && booking.requestId).map((booking) => booking.requestId);
            if (jobs.length) {
                await TransportRequest.updateMany(
                    { _id: { $in: jobs }, status: "accepted", jobStatus: { $in: ["accepted", "onTheWay"] } },
                    { $set: { status: "cancelled", jobStatus: "cancelled", cancelledBy: "transporter", cancelReason: "changedPlans", "statusTimes.cancelled": now } }
                );
                await TripBooking.updateMany({ tripId: trip._id, status: "accepted", requestId: { $in: jobs } }, { $set: { status: "cancelled" } });
            }
            notifyTripClients({ io: ioOf(req), trip: updated, userIds: bookings.map((booking) => booking.clientId), cancelled: true });
        }
        return res.status(200).json({ success: true, status: next });
    } catch (error) {
        console.error("[Transporter] Trip status error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the trip." });
    }
}

/** Same trip on another date (from a past or cancelled one, or a copy of an open one). */
export async function repostTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const old = await TransportTrip.findById(req.params.id).lean();
        if (!old || !sameUser(old.transporterUserId, req.user.userId) || old.status === "hidden") return notFound(res);
        const profile = await activeProfile(req.user.userId);
        if (!profile) return res.status(400).json({ success: false, code: "NO_PROFILE", message: "Publish your transporter profile to post a trip." });
        const { data, errors } = buildTrip({ ...old, departureAt: req.body?.departureAt }, now, profile);
        if (Object.keys(errors).length) return badRequest(res, errors);
        const open = await TransportTrip.countDocuments({ transporterUserId: req.user.userId, status: { $in: ["open", "full"] }, departureAt: { $gt: new Date(now.getTime() - TRIP_LIMITS.maxFlexibleDays * DAY) } });
        if (open >= TRIP_LIMITS.maxOpenTrips) return res.status(429).json({ success: false, message: `You already have ${TRIP_LIMITS.maxOpenTrips} trips on: close some first.` });
        const trip = await TransportTrip.create({ ...data, transporterId: profile._id, transporterUserId: profile.userId, vehicleType: profile.vehicle?.type || "van", features: profile.vehicle?.features || [] });
        const reached = await matchTrip(trip.toObject(), { io: ioOf(req), now }).catch(() => ({ requests: 0, alerts: 0 }));
        return res.status(201).json({ success: true, trip: toTripView(trip.toObject(), { now, viewerId: req.user.userId }), reached });
    } catch (error) {
        console.error("[Transporter] Trip repost error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your trip again." });
    }
}

/* --------------------------------------------------
   One trip
-------------------------------------------------- */

export async function getTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const trip = await TransportTrip.findById(req.params.id).lean();
        if (!trip) return notFound(res);
        const viewerId = req.user?.userId || null;
        const isOwner = sameUser(trip.transporterUserId, viewerId);
        if (!isOwner && (trip.status === "hidden" || (await isPublisherSuspended(trip.transporterUserId)))) return notFound(res);

        const profile = await TransporterProfile.findById(trip.transporterId).lean();
        if (!profile || (!isOwner && profile.status !== "active")) return notFound(res);
        const owner = await User.findById(trip.transporterUserId).select(OWNER_CONTACT_FIELDS).lean();
        const ratings = await ratingsFor([profile.userId]);
        const transporter = toTransporterView(profile, { owner, now, rating: ratings.get(String(profile.userId)) });

        if (isOwner) {
            const bookings = await TripBooking.find({ tripId: trip._id }).sort({ createdAt: -1 }).limit(100).lean();
            const users = await User.find({ _id: { $in: bookings.map((booking) => booking.clientId) } }).select("firstName lastName profileImage").lean();
            const userOf = new Map(users.map((user) => [String(user._id), user]));
            const clientRatings = await ratingsFor(users.map((user) => user._id), "client");
            const pending = bookings.filter((booking) => booking.status === "pending").length;
            return res.status(200).json({
                success: true,
                trip: toTripView(trip, {
                    now,
                    viewerId,
                    transporter,
                    pendingBookings: pending,
                    bookings: bookings.map((booking) => {
                        const user = userOf.get(String(booking.clientId));
                        return toBookingView(booking, { client: { id: String(booking.clientId), name: shortName(user), profileImage: user?.profileImage || "", rating: clientRatings.get(String(booking.clientId)) || null } });
                    }),
                }),
            });
        }

        TransportTrip.updateOne({ _id: trip._id }, { $inc: { views: 1 } }).catch(() => {});
        const mine = viewerId ? await TripBooking.findOne({ tripId: trip._id, clientId: viewerId }).sort({ createdAt: -1 }).lean() : null;
        return res.status(200).json({
            success: true,
            trip: toTripView(trip, { now, viewerId, transporter, contact: owner ? publicContact(profile, owner) : null, myBooking: mine ? toBookingView(mine) : null }),
        });
    } catch (error) {
        console.error("[Transporter] Trip details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this trip." });
    }
}

export async function countTripContact(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        if (req.user?.userId) {
            const trip = await TransportTrip.findById(req.params.id).select("transporterUserId").lean();
            if (trip && sameUser(trip.transporterUserId, req.user.userId)) return res.status(200).json({ success: true });
        }
        await TransportTrip.updateOne({ _id: req.params.id }, { $inc: { contacts: 1 } });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Trip contact error:", error);
        return res.status(200).json({ success: true });
    }
}

/* --------------------------------------------------
   Bookings
-------------------------------------------------- */

export async function bookTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const trip = await TransportTrip.findById(req.params.id).lean();
        if (!trip || trip.status === "hidden" || (await isPublisherSuspended(trip.transporterUserId))) return notFound(res);
        if (sameUser(trip.transporterUserId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your trip." });
        if (!bookable(trip, now)) return res.status(409).json({ success: false, code: "CLOSED", message: "This trip is full or closed." });
        const existing = await TripBooking.exists({ tripId: trip._id, clientId: req.user.userId, status: { $in: ["pending", "accepted"] } });
        if (existing) return res.status(409).json({ success: false, code: "ALREADY", message: "You already booked this trip." });
        const pending = await TripBooking.countDocuments({ clientId: req.user.userId, status: "pending" });
        if (pending >= TRIP_LIMITS.maxPendingBookings) return res.status(429).json({ success: false, message: `You already have ${TRIP_LIMITS.maxPendingBookings} bookings waiting for an answer.` });

        const { data, errors } = buildBooking(req.body || {}, trip);
        if (Object.keys(errors).length) return badRequest(res, errors);
        const booking = await TripBooking.create({ ...data, tripId: trip._id, transporterId: trip.transporterId, transporterUserId: trip.transporterUserId, clientId: req.user.userId, price: estimatePrice(trip, data, now) });
        await TransportTrip.updateOne({ _id: trip._id }, { $inc: { bookings: 1 } });
        const user = await User.findById(req.user.userId).select("firstName lastName").lean();
        notifyNewBooking({ io: ioOf(req), trip, booking: booking.toObject(), name: shortName(user) });
        return res.status(201).json({ success: true, booking: toBookingView(booking.toObject()) });
    } catch (error) {
        console.error("[Transporter] Book error:", error);
        return res.status(500).json({ success: false, message: "Unable to book this trip." });
    }
}

async function ownBooking(req, res) {
    if (!isId(req.params.bookingId)) {
        notFound(res);
        return null;
    }
    const booking = await TripBooking.findById(req.params.bookingId).lean();
    if (!booking || !sameUser(booking.transporterUserId, req.user.userId)) {
        res.status(404).json({ success: false, message: "Booking not found." });
        return null;
    }
    if (booking.status !== "pending") {
        res.status(409).json({ success: false, message: "This booking was already answered." });
        return null;
    }
    return booking;
}

/** The job of an accepted booking (same follow-up as a request). */
export function jobFromBooking(booking, trip, { price = null, now = new Date() } = {}) {
    return {
        clientId: booking.clientId,
        directTransporterId: trip.transporterId,
        pickup: { city: booking.fromCity, address: booking.pickupAddress || "" },
        destination: { city: booking.toCity, address: booking.destinationAddress || "" },
        kind: "intercity",
        when: "scheduled",
        scheduledAt: trip.departureAt,
        flexibleDate: (trip.flexibleDays || 0) > 0,
        category: booking.category,
        description: booking.description || "",
        weightKg: booking.weightKg ?? null,
        loadSize: booking.loadSize || "few",
        vehicleType: trip.vehicleType || "",
        note: booking.message || "",
        status: "accepted",
        expiresAt: trip.departureAt,
        notifiedTransporters: [trip.transporterId],
        transporterId: trip.transporterId,
        transporterUserId: trip.transporterUserId,
        price,
        jobStatus: "accepted",
        statusTimes: { accepted: now },
        tripId: trip._id,
        tripBookingId: booking._id,
    };
}

export async function acceptBooking(req, res) {
    try {
        const booking = await ownBooking(req, res);
        if (!booking) return undefined;
        const now = new Date();
        const trip = await TransportTrip.findById(booking.tripId).lean();
        if (!trip || !["open", "full"].includes(tripStatus(trip, now))) return res.status(409).json({ success: false, message: "This trip is closed." });
        const rawPrice = req.body?.price;
        const price = rawPrice === undefined || rawPrice === null || rawPrice === "" ? booking.price ?? null : Math.round(Number(rawPrice));
        if (price !== null && (!Number.isFinite(price) || price < 1 || price > LIMITS.maxPrice)) return badRequest(res, { price: "Enter the price in MAD, or leave it empty." });

        // Take the kg (only if there is still room: two accepts at once).
        const kg = booking.weightKg || 0;
        const room = trip.capacityKg && kg ? { $expr: { $lte: [{ $add: ["$bookedKg", kg] }, "$capacityKg"] } } : {};
        const taken = await TransportTrip.findOneAndUpdate({ _id: trip._id, status: { $in: ["open", "full"] }, ...room }, { $inc: { bookedKg: kg, accepted: 1 } }, { returnDocument: "after" }).lean();
        if (!taken) return res.status(409).json({ success: false, code: "NO_ROOM", message: `Not enough space left (${kgLeft(trip)} kg).` });

        const marked = await TripBooking.findOneAndUpdate(
            { _id: booking._id, status: "pending" },
            { $set: { status: "accepted", answer: String(req.body?.answer || "").trim().slice(0, 300), answeredAt: now, price } },
            { returnDocument: "after" }
        ).lean();
        if (!marked) {
            await TransportTrip.updateOne({ _id: trip._id }, { $inc: { bookedKg: -kg, accepted: -1 } });
            return res.status(409).json({ success: false, message: "This booking was already answered." });
        }
        const job = await TransportRequest.create(jobFromBooking(marked, taken, { price, now }));
        await TripBooking.updateOne({ _id: booking._id }, { $set: { requestId: job._id } });
        if (taken.capacityKg && taken.bookedKg >= taken.capacityKg && taken.status === "open") await TransportTrip.updateOne({ _id: trip._id, status: "open" }, { $set: { status: "full" } });
        notifyBookingAnswered({ io: ioOf(req), trip: taken, booking: { ...marked, requestId: job._id } });
        return res.status(200).json({ success: true, requestId: String(job._id) });
    } catch (error) {
        console.error("[Transporter] Accept booking error:", error);
        return res.status(500).json({ success: false, message: "Unable to accept this booking." });
    }
}

export async function refuseBooking(req, res) {
    try {
        const booking = await ownBooking(req, res);
        if (!booking) return undefined;
        const updated = await TripBooking.findOneAndUpdate(
            { _id: booking._id, status: "pending" },
            { $set: { status: "refused", answer: String(req.body?.answer || "").trim().slice(0, 300), answeredAt: new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!updated) return res.status(409).json({ success: false, message: "This booking was already answered." });
        const trip = await TransportTrip.findById(booking.tripId).lean();
        if (trip) notifyBookingAnswered({ io: ioOf(req), trip, booking: updated });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Refuse booking error:", error);
        return res.status(500).json({ success: false, message: "Unable to refuse this booking." });
    }
}

/** The client withdraws a booking still waiting (an accepted one is cancelled from its job page). */
export async function cancelBooking(req, res) {
    try {
        if (!isId(req.params.bookingId)) return notFound(res);
        const booking = await TripBooking.findOneAndUpdate({ _id: req.params.bookingId, clientId: req.user.userId, status: "pending" }, { $set: { status: "cancelled" } }, { returnDocument: "after" }).lean();
        if (!booking) return res.status(404).json({ success: false, message: "No booking waiting to cancel." });
        const trip = await TransportTrip.findById(booking.tripId).select("transporterUserId").lean();
        if (trip) notifyBookingWithdrawn({ io: ioOf(req), trip, booking });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Cancel booking error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel your booking." });
    }
}

/* --------------------------------------------------
   Route alerts (client)
-------------------------------------------------- */

const alertView = (alert) => ({ id: String(alert._id), fromCity: alert.fromCity || "", toCity: alert.toCity || "", active: alert.active !== false, sent: alert.sent || 0, lastSentAt: alert.lastSentAt, createdAt: alert.createdAt });

export async function listTripAlerts(req, res) {
    try {
        const alerts = await TripAlert.find({ userId: req.user.userId }).sort({ createdAt: -1 }).lean();
        return res.status(200).json({ success: true, alerts: alerts.map(alertView) });
    } catch (error) {
        console.error("[Transporter] Trip alerts error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your alerts." });
    }
}

export async function createTripAlert(req, res) {
    try {
        const { data, errors } = buildTripAlert(req.body || {});
        if (Object.keys(errors).length) return badRequest(res, errors);
        const count = await TripAlert.countDocuments({ userId: req.user.userId });
        if (count >= TRIP_LIMITS.maxAlerts) return res.status(429).json({ success: false, message: `Up to ${TRIP_LIMITS.maxAlerts} route alerts.` });
        const alert = await TripAlert.create({ ...data, userId: req.user.userId });
        return res.status(201).json({ success: true, alert: alertView(alert.toObject()) });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already have this alert." });
        console.error("[Transporter] Trip alert create error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your alert." });
    }
}

export async function setTripAlert(req, res) {
    try {
        if (!isId(req.params.alertId)) return res.status(404).json({ success: false, message: "Alert not found." });
        const alert = await TripAlert.findOneAndUpdate({ _id: req.params.alertId, userId: req.user.userId }, { $set: { active: req.body?.active !== false && req.body?.active !== "false" } }, { returnDocument: "after" }).lean();
        if (!alert) return res.status(404).json({ success: false, message: "Alert not found." });
        return res.status(200).json({ success: true, alert: alertView(alert) });
    } catch (error) {
        console.error("[Transporter] Trip alert error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your alert." });
    }
}

export async function deleteTripAlert(req, res) {
    try {
        if (!isId(req.params.alertId)) return res.status(404).json({ success: false, message: "Alert not found." });
        const result = await TripAlert.deleteOne({ _id: req.params.alertId, userId: req.user.userId });
        if (!result?.deletedCount) return res.status(404).json({ success: false, message: "Alert not found." });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Trip alert delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your alert." });
    }
}
