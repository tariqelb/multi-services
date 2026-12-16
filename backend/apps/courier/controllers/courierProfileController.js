// backend/apps/courier/controllers/courierProfileController.js
//
// Delivery man profiles (one per user), the map, and the client's saved
// delivery men ("my delivery men").
//   GET    /api/courier/options            choices of the forms
//   GET    /api/courier/me                 my profile (null when not published yet) + prefill + contact check
//   PUT    /api/courier/me                 publish / update (multipart: "data" JSON + "images")
//   DELETE /api/courier/me                 delete my profile
//   PATCH  /api/courier/me/available       { available }  available now (switches itself off after some hours)
//   PATCH  /api/courier/me/visibility      { status: active | hidden }
//   PATCH  /api/courier/me/alerts          { requests, sound, whatsapp }
//   PATCH  /api/courier/me/location        { lat, lng } his position while available (shown rounded to ~1 km)
//   GET    /api/courier/couriers/map       available delivery men ?lat&lng&radius (or ?city): approximate places
//   GET    /api/courier/me/summary         counters of my pages (jobs, requests, offers, rating)
//   GET    /api/courier/couriers       public list (filters, sort, pages, ?saved=true)
//   GET    /api/courier/couriers/:id   public page (contact, ratings, reviews)
//   GET    /api/courier/saved/ids          ids of the couriers I saved
//   PUT / DELETE /api/courier/saved/:courierId

import mongoose from "mongoose";

import CourierProfile from "../models/CourierProfile.js";
import CourierSaved from "../models/CourierSaved.js";
import DeliveryOffer from "../models/DeliveryOffer.js";
import DeliveryRequest from "../models/DeliveryRequest.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isHiddenForRequester, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { serviceReviewSummary } from "../../main/services/userReviews.js";
import { ratingsMap } from "../../main/services/reviews/reviewCore.js";
import { getUserWhatsApp } from "../../main/utils/whatsapp.js";
import { areaCondition, cleanPoint, distanceKm, escapeRegex, roughPoint } from "../../main/utils/places.js";
import { fillHours, hourExpression } from "../../main/utils/analytics.js";
import {
    CANCEL_REASONS,
    CONTACT_PREFERENCES,
    LIMITS,
    LOAD_SIZES,
    SERVICE_AREAS,
    DELIVERY_EXTRAS,
    DELIVERY_SERVICES,
    VEHICLE_FEATURES,
    VEHICLE_TYPES,
} from "../utils/deliveryOptions.js";
import { buildCourierProfile, normalize, readCourierPricing, worksNow } from "../utils/deliveryValidation.js";
import { whatsappAlertsEnabled } from "../services/deliveryExternalAlerts.js";
import { PRICE_KEYS } from "../services/deliveryPricing.js";

export const vehicleImages = createImageUpload({ folder: "multi-services/courier-vehicles", field: "images", maxFiles: LIMITS.maxImages });

export const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || "")) && /^[a-f\d]{24}$/i.test(String(value));
export const sameUser = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Delivery man not found." });

/** His shared position is recent enough to be shown. */
export const isFresh = (profile, now = new Date()) =>
    Boolean(profile?.locationUpdatedAt && now.getTime() - new Date(profile.locationUpdatedAt).getTime() < LIMITS.locationFreshMinutes * 60000);

/** Available = switched on in the last hours. */
export const isAvailable = (profile, now = new Date()) =>
    Boolean(profile?.available && profile.availableAt && now.getTime() - new Date(profile.availableAt).getTime() < LIMITS.availableStaleHours * 3600000);

/* --------------------------------------------------
   Ratings (received as a courier)
-------------------------------------------------- */

export const EMPTY_RATING = { average: 0, count: 0 };

/** Map(userId -> { average, count }) of the reviews received (shared reviews). */
export const ratingsFor = (userIds = [], role = "provider") => ratingsMap("courier", userIds, role);

/* --------------------------------------------------
   Views
-------------------------------------------------- */

export const alertsView = (profile) => ({
    requests: profile?.alerts?.requests !== false,
    sound: profile?.alerts?.sound !== false,
    whatsapp: Boolean(profile?.alerts?.whatsapp),
});

/** Card / page view. No plate (only for the client of an accepted job), short last name. */
export function toCourierView(profile, { owner = null, now = new Date(), mine = false, rating = null } = {}) {
    if (!profile) return null;
    const vehicle = profile.vehicle || {};
    return {
        id: String(profile._id),
        userId: String(profile.userId),
        firstName: profile.firstName,
        lastName: mine ? profile.lastName || "" : profile.lastName ? `${String(profile.lastName).charAt(0)}.` : "",
        companyName: profile.companyName || "",
        profileImage: owner?.profileImage || "",
        bio: profile.bio || "",
        contactPreference: profile.contactPreference || "both",
        baseCity: profile.baseCity,
        serviceArea: profile.serviceArea,
        intercityCities: profile.intercityCities || [],
        neighbourhoods: profile.neighbourhoods || [],
        workDays: profile.workDays || [],
        workFrom: profile.workFrom || "09:00",
        workTo: profile.workTo || "21:00",
        worksNow: worksNow(profile, now),
        vehicle: {
            type: vehicle.type || "motorbike",
            make: vehicle.make || "",
            model: vehicle.model || "",
            capacityKg: vehicle.capacityKg || 0,
            volumeL: vehicle.volumeL ?? null,
            features: vehicle.features || [],
            ...(mine ? { plate: vehicle.plate || "" } : {}),
        },
        images: (profile.images || []).map((image) => ({ path: image.path, ...(mine ? { filename: image.filename } : {}) })),
        services: profile.services || [],
        extras: profile.extras || [],
        maxAdvance: profile.maxAdvance || 0,
        price: Object.fromEntries(PRICE_KEYS.map((key) => [key, profile.price?.[key] ?? null])),
        available: isAvailable(profile, now),
        status: profile.status,
        completedJobs: profile.completedJobs || 0,
        rating: rating || { ...EMPTY_RATING },
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        ...(mine
            ? {
                  switchedAvailable: Boolean(profile.available),
                  availableAt: profile.availableAt,
                  alerts: alertsView(profile),
                  views: profile.views || 0,
                  shareLocation: profile.shareLocation !== false,
                  hasLocation: profile.location?.lat != null && isFresh(profile, now),
              }
            : {}),
    };
}

/* --------------------------------------------------
   Options
-------------------------------------------------- */

export const getDeliveryOptions = (req, res) =>
    res.status(200).json({
        success: true,
        options: {
            vehicleTypes: VEHICLE_TYPES,
            vehicleFeatures: VEHICLE_FEATURES,
            services: DELIVERY_SERVICES,
            extras: DELIVERY_EXTRAS,
            serviceAreas: SERVICE_AREAS,
            contactPreferences: CONTACT_PREFERENCES,
            loadSizes: LOAD_SIZES,
            cancelReasons: CANCEL_REASONS,
            limits: LIMITS,
        },
    });

/* --------------------------------------------------
   My profile
-------------------------------------------------- */

const CONTACT_REQUIRED = "Verify your phone or WhatsApp number in Settings before publishing: clients need a way to reach you.";
const BLOCKED = "Your delivery man profile was blocked by the team. Contact us if you think it is a mistake.";

export const getMyCourierProfile = async (req, res) => {
    try {
        const [profile, user] = await Promise.all([
            CourierProfile.findOne({ userId: req.user.userId }).lean(),
            User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean(),
        ]);
        const contact = user ? contactFromOwner(user) : null;
        const rating = profile ? (await ratingsFor([profile.userId])).get(String(profile.userId)) : null;
        return res.status(200).json({
            success: true,
            profile: toCourierView(profile, { owner: user, mine: true, rating }),
            prefill: { firstName: user?.firstName || "", lastName: user?.lastName || "", profileImage: user?.profileImage || "" },
            contact: contact && {
                phone: contact.phone,
                whatsappNumber: contact.whatsappNumber,
                verified: contact.contactVerified,
                canPublish: Boolean(contact.contactVerified.phone || contact.contactVerified.whatsapp),
            },
            alertChannels: { whatsapp: whatsappAlertsEnabled() && Boolean(user && getUserWhatsApp(user).verified) },
        });
    } catch (error) {
        console.error("[Courier] Mine error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your delivery man profile." });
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

export const saveMyCourierProfile = async (req, res) => {
    let uploaded = [];
    try {
        const body = readFormData(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildCourierProfile(body);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        const { contactVerified } = contactFromOwner(user);
        if (!contactVerified.phone && !contactVerified.whatsapp) return res.status(400).json({ success: false, code: "CONTACT_REQUIRED", message: CONTACT_REQUIRED });

        let profile = await CourierProfile.findOne({ userId: req.user.userId });
        if (profile?.status === "blocked") return res.status(403).json({ success: false, code: "COURIER_BLOCKED", message: BLOCKED });

        // Photos: the ones kept + the new files; the others are deleted after saving.
        const previous = (profile?.images || []).map((image) => ({ filename: image.filename, path: image.path }));
        const keep = new Set(data.keepImages);
        const kept = previous.filter((image) => keep.has(image.filename));
        const files = req.files || [];
        if (kept.length + files.length > LIMITS.maxImages) return badRequest(res, { images: `Add up to ${LIMITS.maxImages} photos of your vehicle.` });
        const dropped = previous.filter((image) => !kept.some((item) => item.filename === image.filename));
        if (files.length) uploaded = await vehicleImages.uploadImages(files);

        const { keepImages: _keep, ...fields } = data;
        if (!profile) profile = new CourierProfile({ userId: req.user.userId });
        profile.set({ ...fields, images: [...kept, ...uploaded] });
        await profile.save();
        uploaded = [];
        if (dropped.length) vehicleImages.deleteImages(dropped).catch(() => {});

        const rating = (await ratingsFor([profile.userId])).get(String(profile.userId));
        return res.status(200).json({ success: true, profile: toCourierView(profile.toObject(), { owner: user, mine: true, rating }) });
    } catch (error) {
        if (uploaded.length) await vehicleImages.deleteImages(uploaded);
        console.error("[Courier] Save error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your delivery man profile." });
    }
};

export const setMyAvailable = async (req, res) => {
    try {
        const available = req.body?.available === true || req.body?.available === "true";
        const profile = await CourierProfile.findOne({ userId: req.user.userId }).select("status").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your delivery man profile first." });
        if (available && profile.status === "blocked") return res.status(403).json({ success: false, code: "COURIER_BLOCKED", message: BLOCKED });
        if (available && profile.status !== "active") return res.status(400).json({ success: false, message: "Your profile is hidden: show it again to be available." });
        const now = new Date();
        const point = available ? cleanPoint(req.body?.location) : null;
        await CourierProfile.updateOne(
            { _id: profile._id },
            {
                $set: {
                    available,
                    availableAt: available ? now : null,
                    // Off: his position is forgotten at once.
                    ...(available ? (point ? { location: point, locationUpdatedAt: now } : {}) : { location: { lat: null, lng: null }, locationUpdatedAt: null }),
                },
            }
        );
        return res.status(200).json({ success: true, available, availableAt: available ? now : null });
    } catch (error) {
        console.error("[Courier] Available error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your availability." });
    }
};

/**
 * PATCH /me/location { lat, lng } — while he is available and shares it
 * (a heartbeat every few minutes from his phone). Only the latest point is
 * kept; clients only ever see it rounded to ~1 km.
 */
export const setMyLocation = async (req, res) => {
    try {
        const point = cleanPoint(req.body || {});
        if (!point) return res.status(400).json({ success: false, message: "Invalid position." });
        const now = new Date();
        const result = await CourierProfile.updateOne(
            { userId: req.user.userId, status: "active", available: true, shareLocation: { $ne: false } },
            { $set: { location: point, locationUpdatedAt: now } }
        );
        return res.status(200).json({ success: true, saved: Boolean(result?.matchedCount) });
    } catch (error) {
        console.error("[Courier] Location error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your position." });
    }
};

export const setMyVisibility = async (req, res) => {
    try {
        const status = req.body?.status === "hidden" ? "hidden" : "active";
        const update = status === "hidden" ? { status, available: false, location: { lat: null, lng: null }, locationUpdatedAt: null } : { status };
        const profile = await CourierProfile.findOneAndUpdate({ userId: req.user.userId, status: { $ne: "blocked" } }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) {
            if (await CourierProfile.exists({ userId: req.user.userId, status: "blocked" })) return res.status(403).json({ success: false, code: "COURIER_BLOCKED", message: BLOCKED });
            return notFound(res);
        }
        return res.status(200).json({ success: true, status: profile.status });
    } catch (error) {
        console.error("[Courier] Visibility error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the visibility." });
    }
};

/** PATCH /me/alerts { requests, sound, whatsapp } */
export const setMyAlerts = async (req, res) => {
    try {
        const body = req.body || {};
        const update = {};
        for (const key of ["requests", "sound", "whatsapp"]) {
            if (typeof body[key] === "boolean") update[`alerts.${key}`] = body[key];
        }
        if (!Object.keys(update).length) return res.status(400).json({ success: false, message: "Nothing to change." });
        const profile = await CourierProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your delivery man profile first." });
        return res.status(200).json({ success: true, alerts: alertsView(profile) });
    } catch (error) {
        console.error("[Courier] Alerts error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your alert settings." });
    }
};

/** PATCH /me/pricing { from, perKm, night, urgent, medium, large, buyForMe, waitAndReturn } — my prices. */
export const setMyPricing = async (req, res) => {
    try {
        const { values, errors } = readCourierPricing(req.body || {});
        if (errors) return badRequest(res, errors);
        if (!Object.keys(values).length) return res.status(400).json({ success: false, message: "Nothing to change." });
        const update = Object.fromEntries(Object.entries(values).map(([key, value]) => [`price.${key}`, value]));
        const profile = await CourierProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your delivery man profile first." });
        return res.status(200).json({ success: true, price: Object.fromEntries(PRICE_KEYS.map((key) => [key, profile.price?.[key] ?? null])) });
    } catch (error) {
        console.error("[Courier] Pricing error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your prices." });
    }
};

/** Deleting the profile: photos and saves too. Requests and reviews stay (history of the clients). */
export async function removeCourierProfile(profile) {
    if (!profile) return;
    await CourierProfile.deleteOne({ _id: profile._id });
    await CourierSaved.deleteMany({ courierId: profile._id });
    await DeliveryOffer.updateMany({ courierId: profile._id, status: "pending" }, { $set: { status: "withdrawn" } });
    if (profile.images?.length) vehicleImages.deleteImages(profile.images).catch(() => {});
}

export const deleteMyCourierProfile = async (req, res) => {
    try {
        const profile = await CourierProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return notFound(res);
        await removeCourierProfile(profile);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Courier] Delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your delivery man profile." });
    }
};

/** GET /me/summary — counters of my Courier pages. */
export const getMySummary = async (req, res) => {
    try {
        const userId = req.user.userId;
        const profile = await CourierProfile.findOne({ userId }).select("_id views").lean();
        const [requests, openRequests, saved, jobs, activeJobs, offers, rating] = await Promise.all([
            DeliveryRequest.countDocuments({ clientId: userId }),
            DeliveryRequest.countDocuments({ clientId: userId, status: "open" }),
            CourierSaved.countDocuments({ userId }),
            profile ? DeliveryRequest.countDocuments({ courierUserId: userId, jobStatus: "delivered" }) : 0,
            profile ? DeliveryRequest.countDocuments({ courierUserId: userId, status: "accepted", jobStatus: { $in: ["accepted", "toPickup", "pickedUp", "onTheWay"] } }) : 0,
            profile ? DeliveryOffer.countDocuments({ courierUserId: userId, status: "pending" }) : 0,
            profile ? ratingsFor([userId]).then((map) => map.get(String(userId)) || { ...EMPTY_RATING }) : { ...EMPTY_RATING },
        ]);
        return res.status(200).json({
            success: true,
            counts: { requests, openRequests, saved, jobs, activeJobs, pendingOffers: offers, views: profile?.views || 0 },
            rating,
            hasProfile: Boolean(profile),
        });
    } catch (error) {
        console.error("[Courier] Summary error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your counters." });
    }
};

/* --------------------------------------------------
   Public list
-------------------------------------------------- */

const MAX_LIMIT = 48;

/** MongoDB filter of the list (pure, tested). */
export function buildCourierListQuery(query = {}, now = new Date()) {
    const filter = { status: "active" };
    const and = [];
    const city = String(query.city || "").trim().slice(0, 60);
    const toCity = String(query.toCity || "").trim().slice(0, 60);
    const area = String(query.area || "");

    if (city && toCity) {
        // From a city to another: intercity couriers of one of the two cities, going there (or anywhere).
        filter.serviceArea = { $in: ["nearby", "both"] };
        and.push({
            $or: [
                { baseCity: areaCondition(city), $or: [{ intercityCities: areaCondition(toCity) }, { intercityCities: { $size: 0 } }] },
                { baseCity: areaCondition(toCity), $or: [{ intercityCities: areaCondition(city) }, { intercityCities: { $size: 0 } }] },
            ],
        });
    } else if (city) {
        filter.baseCity = areaCondition(city);
        if (area === "city") filter.serviceArea = { $in: ["city", "both"] };
        if (area === "nearby") filter.serviceArea = { $in: ["nearby", "both"] };
    } else if (toCity) {
        filter.serviceArea = { $in: ["nearby", "both"] };
        and.push({ $or: [{ intercityCities: areaCondition(toCity) }, { intercityCities: { $size: 0 } }, { baseCity: areaCondition(toCity) }] });
    } else {
        if (area === "city") filter.serviceArea = { $in: ["city", "both"] };
        if (area === "nearby") filter.serviceArea = { $in: ["nearby", "both"] };
    }

    const types = String(query.vehicleType || "").split(",").filter((type) => VEHICLE_TYPES.includes(type));
    if (types.length) filter["vehicle.type"] = { $in: types };
    const minKg = Number(query.minKg);
    if (Number.isFinite(minKg) && minKg > 0) filter["vehicle.capacityKg"] = { $gte: Math.min(minKg, LIMITS.maxCapacityKg) };
    if (DELIVERY_SERVICES.includes(query.service)) filter.services = query.service;
    const extras = String(query.extras || "").split(",").filter((extra) => DELIVERY_EXTRAS.includes(extra));
    if (extras.length) filter.extras = { $all: extras };
    const features = String(query.features || "").split(",").filter((feature) => VEHICLE_FEATURES.includes(feature));
    if (features.length) filter["vehicle.features"] = { $all: features };
    if (query.available === "true" || query.available === "1") {
        filter.available = true;
        filter.availableAt = { $gte: new Date(now.getTime() - LIMITS.availableStaleHours * 3600000) };
    }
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
    available: { availableNow: -1, completedJobs: -1, updatedAt: -1, _id: -1 },
    jobs: { completedJobs: -1, _id: -1 },
    capacity: { "vehicle.capacityKg": -1, _id: -1 },
    price: { priceKnown: -1, "price.from": 1, _id: -1 },
    newest: { createdAt: -1, _id: -1 },
};

export async function savedIdsOf(userId, { Model = CourierSaved } = {}) {
    if (!userId) return new Set();
    const rows = await Model.find({ userId }).select("courierId").lean();
    return new Set(rows.map((row) => String(row.courierId)));
}

export const listCouriers = async (req, res) => {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const sort = LIST_SORTS[req.query.sort] || LIST_SORTS.available;
        const filter = buildCourierListQuery(req.query, now);
        const viewerId = req.user?.userId || null;
        const saved = await savedIdsOf(viewerId);
        if (req.query.saved === "true" || req.query.saved === "1") {
            if (!viewerId) return res.status(200).json({ success: true, couriers: [], pagination: { page, limit, total: 0, totalPages: 1 } });
            filter._id = { $in: [...saved].map((id) => new mongoose.Types.ObjectId(id)) };
        }
        const match = await hideSuspended(filter);
        const fresh = new Date(now.getTime() - LIMITS.availableStaleHours * 3600000);

        const [result] = await CourierProfile.aggregate([
            { $match: match },
            {
                $addFields: {
                    availableNow: { $cond: [{ $and: [{ $eq: ["$available", true] }, { $gte: ["$availableAt", fresh] }] }, 1, 0] },
                    priceKnown: { $cond: [{ $gt: ["$price.from", 0] }, 1, 0] },
                },
            },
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
            couriers: rows.map((row) => ({ ...toCourierView(row, { owner: row.owner?.[0], now, rating: ratings.get(String(row.userId)) }), isSaved: saved.has(String(row._id)) })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Courier] List error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the delivery men." });
    }
};

/* --------------------------------------------------
   Map: available delivery men (approximate places)
-------------------------------------------------- */

const MAP_LIMIT = 300;
const MAP_RADIUS = { default: 8, max: 30 };

/**
 * Query of the map (pure, tested): active and available delivery men, around
 * `point` (those with a recent shared position, in a box) and/or of `city`
 * (placed by their working city when they share no position).
 */
export function courierMapQuery({ point = null, city = "", radiusKm = MAP_RADIUS.default } = {}, now = new Date()) {
    const filter = { status: "active", available: true, availableAt: { $gte: new Date(now.getTime() - LIMITS.availableStaleHours * 3600000) } };
    const or = [];
    if (point) {
        const dLat = radiusKm / 111;
        const dLng = radiusKm / (111 * Math.cos((point.lat * Math.PI) / 180));
        or.push({
            shareLocation: { $ne: false },
            locationUpdatedAt: { $gte: new Date(now.getTime() - LIMITS.locationFreshMinutes * 60000) },
            "location.lat": { $gte: point.lat - dLat, $lte: point.lat + dLat },
            "location.lng": { $gte: point.lng - dLng, $lte: point.lng + dLng },
        });
    }
    if (city) or.push({ baseCity: areaCondition(city) });
    if (or.length) filter.$or = or;
    return filter;
}

/**
 * GET /couriers/map?lat&lng&radius=8&city=Agadir
 * Never the exact place: a shared position is rounded to ~1 km (and its
 * distance to 0.5 km); without one, "area" is null and the page shows him at
 * his working city.
 */
export const listCourierMap = async (req, res) => {
    try {
        const now = new Date();
        const point = cleanPoint({ lat: req.query.lat, lng: req.query.lng });
        const radiusKm = Math.min(MAP_RADIUS.max, Math.max(1, Number(req.query.radius) || MAP_RADIUS.default));
        const city = String(req.query.city || "").trim().slice(0, 60);
        if (!point && !city) return res.status(200).json({ success: true, couriers: [] });
        const filter = await hideSuspended(courierMapQuery({ point, city, radiusKm }, now));
        const types = String(req.query.vehicleType || "").split(",").filter((type) => VEHICLE_TYPES.includes(type));
        if (types.length) filter["vehicle.type"] = { $in: types };
        if (DELIVERY_SERVICES.includes(req.query.service)) filter.services = req.query.service;

        const rows = await CourierProfile.find(filter).select("-searchText").limit(MAP_LIMIT).lean();
        const [owners, ratings] = await Promise.all([User.find({ _id: { $in: rows.map((row) => row.userId) } }).select("profileImage").lean(), ratingsFor(rows.map((row) => row.userId))]);
        const ownerOf = new Map(owners.map((owner) => [String(owner._id), owner]));
        const viewerId = req.user?.userId ? String(req.user.userId) : "";
        const couriers = rows
            .map((row) => {
                const located = row.shareLocation !== false && row.location?.lat != null && isFresh(row, now);
                const exact = located && point ? distanceKm(point, row.location) : null;
                return {
                    ...toCourierView(row, { owner: ownerOf.get(String(row.userId)), now, rating: ratings.get(String(row.userId)) }),
                    area: located ? roughPoint(row.location) : null,
                    approxDistanceKm: exact === null ? null : Math.max(0.5, Math.round(exact * 2) / 2),
                    isMe: String(row.userId) === viewerId,
                };
            })
            .filter((row) => row.approxDistanceKm === null || row.approxDistanceKm <= radiusKm + 0.5)
            .sort((a, b) => (a.approxDistanceKm ?? 999) - (b.approxDistanceKm ?? 999));
        return res.status(200).json({ success: true, center: point, radiusKm: point ? radiusKm : null, couriers });
    } catch (error) {
        console.error("[Courier] Map error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the delivery men around you." });
    }
};

/* --------------------------------------------------
   Public page
-------------------------------------------------- */

export const getCourier = async (req, res) => {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile ID." });
        const profile = await CourierProfile.findById(req.params.id).lean();
        if (!profile || (await isHiddenForRequester(profile.userId, req))) return notFound(res);
        const isOwner = sameUser(profile.userId, req.user?.userId);
        if (profile.status !== "active" && !isOwner && !(await isRequesterAdmin(req))) return notFound(res);

        const [owner, reviews, isSaved] = await Promise.all([
            User.findById(profile.userId).select(OWNER_CONTACT_FIELDS).lean(),
            serviceReviewSummary("courier", profile.userId, { limit: 10 }),
            req.user?.userId ? CourierSaved.exists({ userId: req.user.userId, courierId: profile._id }) : null,
        ]);
        if (!owner) return notFound(res);
        if (!isOwner) CourierProfile.updateOne({ _id: profile._id }, { $inc: { views: 1 } }).catch(() => {});
        const contact = contactFromOwner(owner);
        return res.status(200).json({
            success: true,
            courier: {
                ...toCourierView(profile, { owner, rating: { average: reviews.averageRating, count: reviews.totalReviews } }),
                isOwner,
                isSaved: Boolean(isSaved),
                reviews,
                contact: {
                    phone: profile.contactPreference === "whatsapp" ? "" : contact.phone,
                    whatsappNumber: profile.contactPreference === "call" ? "" : contact.whatsappNumber,
                },
            },
        });
    } catch (error) {
        console.error("[Courier] Details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this delivery man." });
    }
};

/* --------------------------------------------------
   Saved couriers (client)
-------------------------------------------------- */

export const listSavedIds = async (req, res) => {
    try {
        return res.status(200).json({ success: true, ids: [...(await savedIdsOf(req.user.userId))] });
    } catch (error) {
        console.error("[Courier] Saved ids error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your saved delivery men." });
    }
};

/** PUT /saved/:courierId (save) — DELETE (remove) */
export const setSaved = async (req, res) => {
    try {
        if (!isId(req.params.courierId)) return res.status(400).json({ success: false, message: "Invalid delivery man." });
        if (req.method === "DELETE") {
            await CourierSaved.deleteOne({ userId: req.user.userId, courierId: req.params.courierId });
            return res.status(200).json({ success: true, isSaved: false });
        }
        const profile = await CourierProfile.findById(req.params.courierId).select("userId status").lean();
        if (!profile || profile.status !== "active") return notFound(res);
        if (sameUser(profile.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own profile." });
        await CourierSaved.updateOne(
            { userId: req.user.userId, courierId: profile._id },
            { $setOnInsert: { userId: req.user.userId, courierId: profile._id } },
            { upsert: true }
        );
        return res.status(200).json({ success: true, isSaved: true });
    } catch (error) {
        console.error("[Courier] Save courier error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your saved delivery men." });
    }
};

/* --------------------------------------------------
   My activity (My courier space): earnings and jobs
-------------------------------------------------- */

const DAY_MS = 86400000;
const startOfDay = (date) => {
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    return day;
};
const timeOf = (times, key) => (times instanceof Map ? times.get(key) : times?.[key]);

/** A courier's own figures from his jobs and prices (pure, tested). */
export function courierOwnStats({ jobs = [], offers = [], now = new Date() } = {}) {
    const today = startOfDay(now);
    const week = new Date(today.getTime() - 6 * DAY_MS);
    const month = new Date(today.getTime() - 29 * DAY_MS);
    const done = jobs.filter((job) => job.jobStatus === "delivered");
    const doneAt = (job) => new Date(timeOf(job.statusTimes, "delivered") || job.updatedAt || job.createdAt);
    const sum = (list) => list.reduce((total, job) => total + (Number(job.price) || 0), 0);
    const since = (from) => done.filter((job) => doneAt(job) >= from);
    const days = Array.from({ length: 14 }, (_, index) => {
        const day = new Date(today.getTime() - (13 - index) * DAY_MS);
        const next = new Date(day.getTime() + DAY_MS);
        const list = done.filter((job) => doneAt(job) >= day && doneAt(job) < next);
        return { date: day.toISOString().slice(0, 10), jobs: list.length, earnings: sum(list) };
    });
    const answered = offers.filter((offer) => ["accepted", "declined", "expired"].includes(offer.status));
    const accepted = offers.filter((offer) => offer.status === "accepted").length;
    const block = (list) => ({ jobs: list.length, earnings: sum(list) });
    return {
        today: block(since(today)),
        week: block(since(week)),
        month: block(since(month)),
        total: { ...block(done), intercity: done.filter((job) => job.kind === "intercity").length },
        offers: { sent: offers.length, accepted, acceptRate: answered.length ? Math.round((accepted / answered.length) * 100) : null },
        averagePrice: done.length ? Math.round(sum(done) / done.length) : null,
        cancelledByMe: jobs.filter((job) => job.status === "cancelled" && job.cancelledBy === "courier").length,
        days,
    };
}

export const getMyStats = async (req, res) => {
    try {
        const profile = await CourierProfile.findOne({ userId: req.user.userId }).select("_id userId baseCity").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your delivery man profile first." });
        const since = new Date(Date.now() - 30 * DAY_MS);
        const [jobs, offers, ratings, hours, categories] = await Promise.all([
            DeliveryRequest.find({ courierUserId: profile.userId }).select("price kind status jobStatus cancelledBy statusTimes updatedAt createdAt").lean(),
            DeliveryOffer.find({ courierId: profile._id }).select("status").lean(),
            ratingsFor([profile.userId]),
            // When and what clients of his city ask for (last 30 days): the busy hours.
            DeliveryRequest.aggregate([
                { $match: { "pickup.city": areaCondition(profile.baseCity), createdAt: { $gte: since } } },
                { $group: { _id: hourExpression("$createdAt"), count: { $sum: 1 } } },
                { $project: { _id: 0, hour: "$_id", count: 1 } },
            ]),
            DeliveryRequest.aggregate([
                { $match: { "pickup.city": areaCondition(profile.baseCity), createdAt: { $gte: since } } },
                { $group: { _id: "$category", value: { $sum: 1 } } },
                { $sort: { value: -1 } },
                { $limit: 6 },
            ]),
        ]);
        return res.status(200).json({
            success: true,
            stats: {
                ...courierOwnStats({ jobs, offers }),
                rating: ratings.get(String(profile.userId)) || { ...EMPTY_RATING },
                cityDemand: { hours: fillHours(hours || []), categories: (categories || []).filter((row) => row._id).map((row) => ({ name: row._id, value: row.value })) },
            },
        });
    } catch (error) {
        console.error("[Courier] Stats error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your statistics." });
    }
};
