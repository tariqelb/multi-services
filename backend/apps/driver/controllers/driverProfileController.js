// backend/apps/driver/controllers/driverProfileController.js
//
// Taxi driver profiles (one per user).
//   GET    /api/driver/options          choices of the forms
//   GET    /api/driver/me               my profile (null when not published yet) + prefill + contact check
//   PUT    /api/driver/me               publish / update (multipart: "data" JSON + "carImages")
//   PATCH  /api/driver/me/online        { online, location? }  go online / offline (also a heartbeat)
//   PATCH  /api/driver/me/visibility    { status: active | hidden }
//   DELETE /api/driver/me               delete my driver profile
//   GET    /api/driver/drivers          public list (filters, sort, pages)
//   GET    /api/driver/drivers/:id      public profile (contact, ratings, shared trips)

import mongoose from "mongoose";

import DriverProfile from "../models/DriverProfile.js";
import SharedTrip from "../models/SharedTrip.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isHiddenForRequester, isRequesterAdmin } from "../../main/services/accountStatus.js";
import UserReview from "../../main/models/UserReview.js";
import { serviceReviewSummary } from "../../main/services/userReviews.js";
import { ratingsMap, shortPerson, toReviewView } from "../../main/services/reviews/reviewCore.js";
import { CANCEL_REASONS, CAR_COLORS, CONTACT_PREFERENCES, LANGUAGES, LIMITS, PARCEL_SIZES, SERVICE_AREAS } from "../utils/driverOptions.js";
import { buildDriverProfile, normalize } from "../utils/driverValidation.js";
import { areaCondition, cleanPoint, distanceKm, escapeRegex, roughPoint } from "../utils/geo.js";
import DriverFavorite from "../models/DriverFavorite.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import { getUserWhatsApp } from "../../main/utils/whatsapp.js";
import { smsAlertsEnabled, whatsappAlertsEnabled } from "../services/driverExternalAlerts.js";
import { BLOCKED_MESSAGES, refuseIfBlocked } from "../services/taxiBlocks.js";
import { pricingView, readPricing } from "../services/ridePricing.js";

export const carImages = createImageUpload({ folder: "multi-services/driver-cars", field: "carImages", maxFiles: LIMITS.maxCarImages });

export const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || "")) && /^[a-f\d]{24}$/i.test(String(value));
export const sameUser = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });

/** Online = switched on and seen in the last hours (a closed browser does not stay online forever). */
export const isOnline = (profile, now = new Date()) =>
    Boolean(profile?.online && profile.lastSeenAt && now.getTime() - new Date(profile.lastSeenAt).getTime() < LIMITS.onlineStaleHours * 3600000);

/* --------------------------------------------------
   Ratings (reviews received as a driver)
-------------------------------------------------- */

export const EMPTY_RATING = { average: 0, count: 0 };

/** Map(userId -> { average, count }) of the reviews received as a driver (shared reviews). */
export const ratingsFor = (userIds = [], role = "provider") => ratingsMap("driver", userIds, role);

/* --------------------------------------------------
   Views
-------------------------------------------------- */

/** How a driver is alerted (sound, WhatsApp, SMS, parcel requests). */
export const alertsView = (profile) => ({
    sound: profile?.alerts?.sound !== false,
    whatsapp: Boolean(profile?.alerts?.whatsapp),
    sms: Boolean(profile?.alerts?.sms),
    parcels: profile?.alerts?.parcels !== false,
});

/** Public card / page view. No plate (only for the client of an accepted ride). */
export function toDriverView(profile, { owner = null, now = new Date(), mine = false, rating = null } = {}) {
    if (!profile) return null;
    return {
        id: String(profile._id),
        userId: String(profile.userId),
        firstName: profile.firstName,
        lastName: mine ? profile.lastName || "" : profile.lastName ? `${String(profile.lastName).charAt(0)}.` : "",
        profileImage: owner?.profileImage || "",
        bio: profile.bio || "",
        languages: profile.languages || [],
        contactPreference: profile.contactPreference || "both",
        baseCity: profile.baseCity,
        serviceArea: profile.serviceArea,
        intercityCities: profile.intercityCities || [],
        acceptsParcels: profile.acceptsParcels !== false,
        taxiNumber: profile.taxiNumber || "",
        car: {
            make: profile.car?.make || "",
            model: profile.car?.model || "",
            color: profile.car?.color || "",
            year: profile.car?.year ?? null,
            seats: profile.car?.seats || 4,
            airConditioning: Boolean(profile.car?.airConditioning),
            ...(mine ? { plate: profile.car?.plate || "" } : {}),
        },
        carImages: (profile.carImages || []).map((image) => ({ path: image.path, ...(mine ? { filename: image.filename } : {}) })),
        online: isOnline(profile, now),
        // Approximate place (~1 km) of an online driver, for the "nearby" hint.
        area: isOnline(profile, now) && profile.location?.lat != null ? roughPoint(profile.location) : null,
        status: profile.status,
        completedRides: profile.completedRides || 0,
        rating: rating || { ...EMPTY_RATING },
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        ...(mine
            ? {
                  switchedOnline: Boolean(profile.online),
                  lastSeenAt: profile.lastSeenAt,
                  alerts: alertsView(profile),
                  pricing: pricingView(profile),
              }
            : {}),
    };
}

/* --------------------------------------------------
   Options
-------------------------------------------------- */

export const getDriverOptions = (req, res) =>
    res.status(200).json({
        success: true,
        options: {
            serviceAreas: SERVICE_AREAS,
            languages: LANGUAGES,
            carColors: CAR_COLORS,
            contactPreferences: CONTACT_PREFERENCES,
            cancelReasons: CANCEL_REASONS,
            parcelSizes: PARCEL_SIZES,
            limits: LIMITS,
        },
    });

/* --------------------------------------------------
   My profile
-------------------------------------------------- */

const CONTACT_REQUIRED = "Verify your phone or WhatsApp number in Settings before publishing: clients need a way to reach you.";

export const getMyDriverProfile = async (req, res) => {
    try {
        const [profile, user] = await Promise.all([
            DriverProfile.findOne({ userId: req.user.userId }).lean(),
            User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean(),
        ]);
        const contact = user ? contactFromOwner(user) : null;
        const rating = profile ? (await ratingsFor([profile.userId])).get(String(profile.userId)) : null;
        return res.status(200).json({
            success: true,
            profile: toDriverView(profile, { owner: user, mine: true, rating }),
            prefill: { firstName: user?.firstName || "", lastName: user?.lastName || "", profileImage: user?.profileImage || "" },
            contact: contact && {
                phone: contact.phone,
                whatsappNumber: contact.whatsappNumber,
                verified: contact.contactVerified,
                canPublish: Boolean(contact.contactVerified.phone || contact.contactVerified.whatsapp),
            },
            // Ways to alert the driver of new requests outside the app.
            alertChannels: {
                whatsapp: whatsappAlertsEnabled() && Boolean(user && getUserWhatsApp(user).verified),
                sms: smsAlertsEnabled() && Boolean(user?.phoneVerified && user?.phoneNumber),
            },
        });
    } catch (error) {
        console.error("[Driver] Mine error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your driver profile." });
    }
};

export function readFormData(req) {
    const raw = req.body?.data;
    if (typeof raw === "string") {
        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    }
    return req.body || {};
}

export const saveMyDriverProfile = async (req, res) => {
    let uploaded = [];
    try {
        const body = readFormData(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });

        const { data, errors } = buildDriverProfile(body);
        if (Object.keys(errors).length) return badRequest(res, errors);
        if (await refuseIfBlocked(res, req.user.userId, "driver")) return undefined;

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        const { contactVerified } = contactFromOwner(user);
        if (!contactVerified.phone && !contactVerified.whatsapp) {
            return res.status(400).json({ success: false, code: "CONTACT_REQUIRED", message: CONTACT_REQUIRED });
        }

        let profile = await DriverProfile.findOne({ userId: req.user.userId });

        // Car photos: the ones kept + the new files; the others are deleted after saving.
        const previous = (profile?.carImages || []).map((image) => ({ filename: image.filename, path: image.path }));
        const keep = new Set(data.keepImages);
        const kept = previous.filter((image) => keep.has(image.filename));
        const files = req.files || [];
        if (kept.length + files.length > LIMITS.maxCarImages) {
            return badRequest(res, { carImages: `Add up to ${LIMITS.maxCarImages} photos of your taxi.` });
        }
        const dropped = previous.filter((image) => !kept.some((item) => item.filename === image.filename));
        if (files.length) uploaded = await carImages.uploadImages(files);

        const { keepImages: _keep, ...fields } = data;
        if (!profile) profile = new DriverProfile({ userId: req.user.userId });
        profile.set({ ...fields, carImages: [...kept, ...uploaded] });
        await profile.save();
        uploaded = [];
        if (dropped.length) carImages.deleteImages(dropped).catch(() => {});

        const rating = (await ratingsFor([profile.userId])).get(String(profile.userId));
        return res.status(200).json({ success: true, profile: toDriverView(profile.toObject(), { owner: user, mine: true, rating }) });
    } catch (error) {
        if (uploaded.length) await carImages.deleteImages(uploaded);
        console.error("[Driver] Save error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your driver profile." });
    }
};

export const setMyOnline = async (req, res) => {
    try {
        const online = req.body?.online === true || req.body?.online === "true";
        const point = cleanPoint(req.body?.location);

        // { keepAlive: true } (the Android app in the background): refresh the
        // position of a driver who is ALREADY online, never put him online again
        // (he may have gone offline from another device).
        if (req.body?.keepAlive === true) {
            const set = { lastSeenAt: new Date() };
            if (point) Object.assign(set, { location: point, locationUpdatedAt: new Date() });
            const kept = await DriverProfile.findOneAndUpdate(
                { userId: req.user.userId, online: true, status: "active" },
                { $set: set },
                { returnDocument: "after" }
            ).lean();
            return res.status(200).json({ success: true, online: Boolean(kept && isOnline(kept)), lastSeenAt: kept?.lastSeenAt || null, hasLocation: kept?.location?.lat != null });
        }

        const update = { online, lastSeenAt: new Date() };
        if (point) Object.assign(update, { location: point, locationUpdatedAt: new Date() });
        if (!online) Object.assign(update, { location: { lat: null, lng: null }, locationUpdatedAt: null });

        const profile = await DriverProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your driver profile first." });
        if (online && profile.status === "blocked") {
            await DriverProfile.updateOne({ _id: profile._id }, { $set: { online: false } });
            return res.status(403).json({ success: false, code: "TAXI_BLOCKED", message: BLOCKED_MESSAGES.driver });
        }
        if (online && profile.status !== "active") {
            return res.status(400).json({ success: false, message: "Your profile is hidden: show it again to go online." });
        }
        return res.status(200).json({ success: true, online: isOnline(profile), lastSeenAt: profile.lastSeenAt, hasLocation: profile.location?.lat != null });
    } catch (error) {
        console.error("[Driver] Online error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your status." });
    }
};

export const setMyVisibility = async (req, res) => {
    try {
        const status = req.body?.status === "hidden" ? "hidden" : "active";
        const update = status === "hidden" ? { status, online: false } : { status };
        // A profile blocked by an admin stays blocked.
        const profile = await DriverProfile.findOneAndUpdate({ userId: req.user.userId, status: { $ne: "blocked" } }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) {
            if (await DriverProfile.exists({ userId: req.user.userId, status: "blocked" })) return res.status(403).json({ success: false, code: "TAXI_BLOCKED", message: BLOCKED_MESSAGES.driver });
            return res.status(404).json({ success: false, message: "Driver profile not found." });
        }
        return res.status(200).json({ success: true, status: profile.status });
    } catch (error) {
        console.error("[Driver] Visibility error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the visibility." });
    }
};

/** Deleting the profile: car photos too. Rides and reviews stay (history of the clients). */
export async function removeDriverProfile(profile) {
    if (!profile) return;
    await DriverProfile.deleteOne({ _id: profile._id });
    await DriverFavorite.deleteMany({ driverId: profile._id });
    await SharedTrip.updateMany({ driverId: profile._id, status: { $in: ["open", "full"] } }, { $set: { status: "cancelled" } });
    if (profile.carImages?.length) carImages.deleteImages(profile.carImages).catch(() => {});
}

export const deleteMyDriverProfile = async (req, res) => {
    try {
        const profile = await DriverProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Driver profile not found." });
        await removeDriverProfile(profile);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your driver profile." });
    }
};

/* --------------------------------------------------
   Public list
-------------------------------------------------- */

const MAX_LIMIT = 48;

/** MongoDB filter of the list (pure, tested). */
export function buildDriverListQuery(query = {}, now = new Date()) {
    const filter = { status: "active" };
    const and = [];

    const city = String(query.city || "").trim().slice(0, 60);
    if (city) filter.baseCity = areaCondition(city); // the city and its metro area

    const area = String(query.area || "");
    if (area === "city") filter.serviceArea = { $in: ["city", "both"] };
    if (area === "intercity") filter.serviceArea = { $in: ["intercity", "both"] };

    // Drives to this city (intercity drivers listing it, or every intercity driver when none listed).
    const toCity = String(query.toCity || "").trim().slice(0, 60);
    if (toCity) {
        filter.serviceArea = { $in: ["intercity", "both"] };
        and.push({ $or: [{ intercityCities: areaCondition(toCity) }, { intercityCities: { $size: 0 } }] });
    }

    if (query.online === "true" || query.online === "1") {
        filter.online = true;
        filter.lastSeenAt = { $gte: new Date(now.getTime() - LIMITS.onlineStaleHours * 3600000) };
    }
    if (LANGUAGES.includes(String(query.language || ""))) filter.languages = String(query.language);
    if (query.ac === "true" || query.ac === "1") filter["car.airConditioning"] = true;
    const seats = Number(query.minSeats);
    if (Number.isFinite(seats) && seats > 1) filter["car.seats"] = { $gte: Math.min(seats, LIMITS.maxSeats) };

    normalize(query.q || "")
        .trim()
        .slice(0, 80)
        .split(/\s+/)
        .filter((word) => word.length > 1)
        .slice(0, 6)
        .forEach((word) => and.push({ searchText: { $regex: escapeRegex(word) } }));

    if (and.length) filter.$and = and;
    return filter;
}

const LIST_SORTS = {
    online: { onlineNow: -1, completedRides: -1, updatedAt: -1, _id: -1 },
    rides: { completedRides: -1, _id: -1 },
    newest: { createdAt: -1, _id: -1 },
};

export const listDrivers = async (req, res) => {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const sort = LIST_SORTS[req.query.sort] || LIST_SORTS.online;
        const filter = buildDriverListQuery(req.query, now);
        const viewerId = req.user?.userId || null;
        const favorites = viewerId ? await favoriteIdsOf(viewerId) : new Set();
        if (req.query.favorites === "true" || req.query.favorites === "1") {
            if (!viewerId) return res.status(200).json({ success: true, drivers: [], pagination: { page, limit, total: 0, totalPages: 1 } });
            filter._id = { $in: [...favorites].map((id) => new mongoose.Types.ObjectId(id)) };
        }
        const match = await hideSuspended(filter);
        const fresh = new Date(now.getTime() - LIMITS.onlineStaleHours * 3600000);

        const [result] = await DriverProfile.aggregate([
            { $match: match },
            { $addFields: { onlineNow: { $cond: [{ $and: [{ $eq: ["$online", true] }, { $gte: ["$lastSeenAt", fresh] }] }, 1, 0] } } },
            { $sort: sort },
            {
                $facet: {
                    items: [
                        { $skip: (page - 1) * limit },
                        { $limit: limit },
                        { $project: { searchText: 0 } },
                        {
                            $lookup: {
                                from: User.collection.name,
                                let: { ownerId: "$userId" },
                                pipeline: [{ $match: { $expr: { $eq: ["$_id", "$$ownerId"] } } }, { $project: { profileImage: 1 } }],
                                as: "owner",
                            },
                        },
                    ],
                    total: [{ $count: "count" }],
                },
            },
        ]);

        const rows = result?.items || [];
        const total = result?.total?.[0]?.count || 0;
        const ratings = await ratingsFor(rows.map((row) => row.userId));
        return res.status(200).json({
            success: true,
            drivers: rows.map((row) => ({ ...toDriverView(row, { owner: row.owner?.[0], now, rating: ratings.get(String(row.userId)) }), isFavorite: favorites.has(String(row._id)) })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Driver] List error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the drivers." });
    }
};

/* --------------------------------------------------
   Public profile
-------------------------------------------------- */

/* --------------------------------------------------
   Taxi map: online taxis around a place (approximate)
-------------------------------------------------- */

const MAP_LIMIT = 300;
const MAP_RADIUS = { default: 10, max: 30 };

/** Query of the online taxis with a recent position, around `point` or in `city`. */
export function taxiMapQuery({ point = null, city = "", radiusKm = MAP_RADIUS.default } = {}, now = new Date()) {
    const filter = {
        status: "active",
        online: true,
        lastSeenAt: { $gte: new Date(now.getTime() - LIMITS.onlineStaleHours * 3600000) },
        locationUpdatedAt: { $gte: new Date(now.getTime() - LIMITS.driverLocationFreshMinutes * 60000) },
        "location.lat": { $ne: null },
    };
    if (point) {
        // Box around the point (1° latitude ≈ 111 km); the exact distance is checked after.
        const dLat = radiusKm / 111;
        const dLng = radiusKm / (111 * Math.cos((point.lat * Math.PI) / 180));
        filter["location.lat"] = { $gte: point.lat - dLat, $lte: point.lat + dLat };
        filter["location.lng"] = { $gte: point.lng - dLng, $lte: point.lng + dLng };
    } else if (city) {
        filter.baseCity = areaCondition(city);
    }
    return filter;
}

/**
 * GET /drivers/map?lat&lng&radius=10 | ?city=Agadir
 * Online taxis with a recent position. Never the exact place: each taxi is
 * shown on a point rounded to ~1 km, with a rounded distance.
 */
export const listTaxiMap = async (req, res) => {
    try {
        const now = new Date();
        const point = cleanPoint({ lat: req.query.lat, lng: req.query.lng });
        const radiusKm = Math.min(MAP_RADIUS.max, Math.max(1, Number(req.query.radius) || MAP_RADIUS.default));
        const city = String(req.query.city || "").trim().slice(0, 80);
        const filter = await hideSuspended(taxiMapQuery({ point, city, radiusKm }, now));

        const rows = await DriverProfile.find(filter).select("-searchText").limit(MAP_LIMIT).lean();
        const near = point ? rows.filter((row) => (distanceKm(point, row.location) ?? Infinity) <= radiusKm) : rows;
        const [owners, ratings] = await Promise.all([
            User.find({ _id: { $in: near.map((row) => row.userId) } }).select("profileImage").lean(),
            ratingsFor(near.map((row) => row.userId)),
        ]);
        const ownerOf = new Map(owners.map((owner) => [String(owner._id), owner]));
        const viewerId = req.user?.userId ? String(req.user.userId) : "";

        const drivers = near
            .map((row) => {
                const view = toDriverView(row, { owner: ownerOf.get(String(row.userId)), now, rating: ratings.get(String(row.userId)) });
                const exact = point ? distanceKm(point, row.location) : null;
                return {
                    ...view,
                    area: roughPoint(row.location),
                    // Rounded to 0.5 km: close enough to choose, never the exact place.
                    approxDistanceKm: exact === null ? null : Math.max(0.5, Math.round(exact * 2) / 2),
                    isMe: String(row.userId) === viewerId,
                };
            })
            .sort((a, b) => (a.approxDistanceKm ?? 999) - (b.approxDistanceKm ?? 999));

        return res.status(200).json({ success: true, center: point, radiusKm: point ? radiusKm : null, drivers });
    } catch (error) {
        console.error("[Driver] Taxi map error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the taxis around you." });
    }
};

export const getDriver = async (req, res) => {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile ID." });
        const profile = await DriverProfile.findById(req.params.id).lean();
        if (!profile || (await isHiddenForRequester(profile.userId, req))) {
            return res.status(404).json({ success: false, message: "Driver not found." });
        }
        const isOwner = sameUser(profile.userId, req.user?.userId);
        if (profile.status !== "active" && !isOwner && !(await isRequesterAdmin(req))) {
            return res.status(404).json({ success: false, message: "Driver not found." });
        }

        const now = new Date();
        const [owner, reviews, trips] = await Promise.all([
            User.findById(profile.userId).select(OWNER_CONTACT_FIELDS).lean(),
            serviceReviewSummary("driver", profile.userId, { limit: 10 }),
            SharedTrip.find({ driverId: profile._id, status: { $in: ["open", "full"] }, departureAt: { $gt: now } }).sort({ departureAt: 1 }).limit(10).lean(),
        ]);
        if (!owner) return res.status(404).json({ success: false, message: "Driver not found." });
        if (!isOwner) DriverProfile.updateOne({ _id: profile._id }, { $inc: { views: 1 } }).catch(() => {});

        const contact = contactFromOwner(owner);
        return res.status(200).json({
            success: true,
            driver: {
                ...toDriverView(profile, { owner, now, rating: { average: reviews.averageRating, count: reviews.totalReviews } }),
                isOwner,
                isFavorite: Boolean(req.user?.userId && (await DriverFavorite.exists({ userId: req.user.userId, driverId: profile._id }))),
                reviews,
                trips: trips.map((trip) => ({
                    id: String(trip._id),
                    fromCity: trip.fromCity,
                    toCity: trip.toCity,
                    departureAt: trip.departureAt,
                    pricePerPerson: trip.pricePerPerson,
                    placesLeft: Math.max(0, trip.places - (trip.passengers || []).reduce((sum, passenger) => sum + passenger.places, 0)),
                    status: trip.status,
                })),
                contact: {
                    phone: profile.contactPreference === "whatsapp" ? "" : contact.phone,
                    whatsappNumber: profile.contactPreference === "call" ? "" : contact.whatsappNumber,
                    contactVerified: contact.contactVerified,
                },
            },
        });
    } catch (error) {
        console.error("[Driver] Details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this driver." });
    }
};


/* --------------------------------------------------
   Alert settings
-------------------------------------------------- */

/** PATCH /me/alerts { sound, whatsapp, sms } */
export const setMyAlerts = async (req, res) => {
    try {
        const body = req.body || {};
        const update = {};
        for (const key of ["sound", "whatsapp", "sms", "parcels"]) {
            if (typeof body[key] === "boolean") update[`alerts.${key}`] = body[key];
        }
        // Receive parcel requests at all (also in the profile form).
        if (typeof body.acceptsParcels === "boolean") update.acceptsParcels = body.acceptsParcels;
        if (!Object.keys(update).length) return res.status(400).json({ success: false, message: "Nothing to change." });
        const profile = await DriverProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your driver profile first." });
        return res.status(200).json({ success: true, alerts: alertsView(profile), acceptsParcels: profile.acceptsParcels !== false });
    } catch (error) {
        console.error("[Driver] Alerts error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your alert settings." });
    }
};

/** PATCH /me/pricing { perKm, pickupFee, minimum, nightPercent } — my prices (private). */
export const setMyPricing = async (req, res) => {
    try {
        const { values, errors } = readPricing(req.body || {});
        if (errors) return badRequest(res, errors);
        if (!Object.keys(values).length) return res.status(400).json({ success: false, message: "Nothing to change." });
        const update = Object.fromEntries(Object.entries(values).map(([key, value]) => [`pricing.${key}`, value]));
        const profile = await DriverProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your driver profile first." });
        return res.status(200).json({ success: true, pricing: pricingView(profile) });
    } catch (error) {
        console.error("[Driver] Pricing error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your prices." });
    }
};

/* --------------------------------------------------
   Favourite drivers (client)
-------------------------------------------------- */

export async function favoriteIdsOf(userId) {
    const rows = await DriverFavorite.find({ userId }).select("driverId").lean();
    return new Set(rows.map((row) => String(row.driverId)));
}

/** PUT /favorites/:driverId (add) — DELETE (remove) */
export const setFavorite = async (req, res) => {
    try {
        if (!isId(req.params.driverId)) return res.status(400).json({ success: false, message: "Invalid driver." });
        if (req.method === "DELETE") {
            await DriverFavorite.deleteOne({ userId: req.user.userId, driverId: req.params.driverId });
            return res.status(200).json({ success: true, isFavorite: false });
        }
        const profile = await DriverProfile.findById(req.params.driverId).select("userId status").lean();
        if (!profile || profile.status !== "active") return res.status(404).json({ success: false, message: "Driver not found." });
        if (sameUser(profile.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own profile." });
        await DriverFavorite.updateOne({ userId: req.user.userId, driverId: profile._id }, { $setOnInsert: { userId: req.user.userId, driverId: profile._id } }, { upsert: true });
        return res.status(200).json({ success: true, isFavorite: true });
    } catch (error) {
        console.error("[Driver] Favorite error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your favourites." });
    }
};

/* --------------------------------------------------
   My statistics (driver)
-------------------------------------------------- */

const startOfDay = (date) => {
    const day = new Date(date);
    day.setUTCHours(0, 0, 0, 0);
    return day;
};

/** Earnings and activity of a driver (pure: from his rides and offers). Exported for tests. */
export function driverStats({ rides = [], offers = [], tripsCompleted = [], now = new Date() }) {
    const today = startOfDay(now);
    const week = new Date(today.getTime() - 6 * 86400000);
    const month = new Date(today.getTime() - 29 * 86400000);
    const done = rides.filter((ride) => ride.rideStatus === "completed");
    const doneAt = (ride) => new Date(ride.statusTimes?.completed || ride.updatedAt || ride.createdAt);
    const sum = (list) => list.reduce((total, ride) => total + (Number(ride.price) || 0), 0);
    const tripIncome = (list) => list.reduce((total, trip) => total + (trip.pricePerPerson || 0) * (trip.passengers || []).reduce((count, passenger) => count + (passenger.places || 1), 0), 0);
    const inRange = (from) => done.filter((ride) => doneAt(ride) >= from);
    const tripsIn = (from) => tripsCompleted.filter((trip) => new Date(trip.departureAt) >= from);

    // Last 14 days, for the chart.
    const days = Array.from({ length: 14 }, (_, index) => {
        const day = new Date(today.getTime() - (13 - index) * 86400000);
        const next = new Date(day.getTime() + 86400000);
        const list = done.filter((ride) => doneAt(ride) >= day && doneAt(ride) < next);
        return { date: day.toISOString().slice(0, 10), rides: list.length, earnings: sum(list) };
    });

    const answered = offers.filter((offer) => ["accepted", "declined", "expired"].includes(offer.status));
    const accepted = offers.filter((offer) => offer.status === "accepted").length;
    const cancelledByMe = rides.filter((ride) => ride.rideStatus === "cancelled" && ride.cancelledBy === "driver").length;

    return {
        today: { rides: inRange(today).length, earnings: sum(inRange(today)) },
        week: { rides: inRange(week).length, earnings: sum(inRange(week)) + tripIncome(tripsIn(week)) },
        month: { rides: inRange(month).length, earnings: sum(inRange(month)) + tripIncome(tripsIn(month)) },
        total: { rides: done.length, earnings: sum(done) + tripIncome(tripsCompleted), trips: tripsCompleted.length },
        offers: { sent: offers.length, accepted, acceptRate: answered.length ? Math.round((accepted / answered.length) * 100) : null },
        averagePrice: done.length ? Math.round(sum(done) / done.length) : null,
        cancelledByMe,
        days,
    };
}

export const getMyStats = async (req, res) => {
    try {
        const profile = await DriverProfile.findOne({ userId: req.user.userId }).select("_id userId").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your driver profile first." });
        const [rides, offers, tripsCompleted, ratings] = await Promise.all([
            RideRequest.find({ driverUserId: profile.userId }).select("price rideStatus cancelledBy statusTimes updatedAt createdAt").lean(),
            RideOffer.find({ driverId: profile._id }).select("status").lean(),
            SharedTrip.find({ driverId: profile._id, status: "completed" }).select("pricePerPerson passengers.places departureAt").lean(),
            ratingsFor([profile.userId]),
        ]);
        return res.status(200).json({ success: true, stats: { ...driverStats({ rides, offers, tripsCompleted }), rating: ratings.get(String(profile.userId)) || { ...EMPTY_RATING } } });
    } catch (error) {
        console.error("[Driver] Stats error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your statistics." });
    }
};

/* --------------------------------------------------
   My reviews (Reviews page, "Mine" tab)
-------------------------------------------------- */

// Same answer as before, from the shared reviews (main/models/UserReview.js).
const legacyView = (review, person) => {
    const view = toReviewView(review, { person });
    return { ...view, rideId: view.subject?.type === "ride" ? view.subject.id : "", tripId: view.subject?.type === "trip" ? view.subject.id : "", person, role: review.role === "provider" ? "driver" : "client" };
};

export const listMyReviews = async (req, res) => {
    try {
        const me = new mongoose.Types.ObjectId(String(req.user.userId));
        const [received, given] = await Promise.all([
            UserReview.find({ service: "driver", status: "visible", reviewedUser: me }).populate("reviewer", "firstName lastName profileImage").sort({ createdAt: -1 }).limit(100).lean(),
            UserReview.find({ service: "driver", reviewer: me }).populate("reviewedUser", "firstName lastName profileImage").sort({ createdAt: -1 }).limit(100).lean(),
        ]);
        const summary = (list) => ({
            averageRating: list.length ? Math.round((list.reduce((sum, review) => sum + review.rating, 0) / list.length) * 10) / 10 : 0,
            totalReviews: list.length,
        });
        const asDriver = received.filter((review) => review.role === "provider");
        const asClient = received.filter((review) => review.role === "client");
        return res.status(200).json({
            success: true,
            asDriver: { ...summary(asDriver), reviews: asDriver.map((review) => legacyView(review, shortPerson(review.reviewer))) },
            asClient: { ...summary(asClient), reviews: asClient.map((review) => legacyView(review, shortPerson(review.reviewer))) },
            given: given.map((review) => legacyView(review, shortPerson(review.reviewedUser))),
        });
    } catch (error) {
        console.error("[Driver] My reviews error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your reviews." });
    }
};

/* --------------------------------------------------
   My publications (counters of "My profile" and "My publications")
-------------------------------------------------- */

export const getMyPublications = async (req, res) => {
    try {
        const me = new mongoose.Types.ObjectId(String(req.user.userId));
        const now = new Date();
        const profile = await DriverProfile.findOne({ userId: me }).select("_id views completedRides status").lean();
        const [trips, upcomingTrips, requests, activeRequests, bookings, driven, user, rating, asClient, favorites] = await Promise.all([
            SharedTrip.countDocuments({ driverUserId: me }),
            SharedTrip.countDocuments({ driverUserId: me, status: { $in: ["open", "full"] }, departureAt: { $gt: now } }),
            RideRequest.countDocuments({ clientId: me }),
            RideRequest.countDocuments({
                clientId: me,
                $or: [{ status: "open", expiresAt: { $gt: now } }, { status: "accepted", rideStatus: { $in: ["accepted", "onTheWay", "arrived", "started"] } }],
            }),
            SharedTrip.countDocuments({ "passengers.userId": me }),
            RideRequest.countDocuments({ driverUserId: me, rideStatus: "completed" }),
            User.findById(me).select("profileImage").lean(),
            ratingsFor([me]),
            ratingsFor([me], "client"),
            // My favourite drivers (the heart).
            DriverFavorite.countDocuments({ userId: me }),
        ]);
        const driverRating = rating.get(String(me)) || { ...EMPTY_RATING };
        return res.status(200).json({
            success: true,
            user: { id: String(me), profileImage: user?.profileImage || "" },
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            counts: { trips, upcomingTrips, requests, activeRequests, bookings, driven, favorites, views: profile?.views || 0 },
            rating: { averageRating: driverRating.average, totalReviews: driverRating.count },
            clientRating: asClient.get(String(me)) ? { averageRating: asClient.get(String(me)).average, totalReviews: asClient.get(String(me)).count } : { averageRating: 0, totalReviews: 0 },
        });
    } catch (error) {
        console.error("[Driver] Publications error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your publications." });
    }
};
