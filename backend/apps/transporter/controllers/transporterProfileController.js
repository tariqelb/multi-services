// backend/apps/transporter/controllers/transporterProfileController.js
//
// Transporter profiles (one per user) and the client's saved transporters.
//   GET    /api/transporter/options            choices of the forms
//   GET    /api/transporter/me                 my profile (null when not published yet) + prefill + contact check
//   PUT    /api/transporter/me                 publish / update (multipart: "data" JSON + "images")
//   DELETE /api/transporter/me                 delete my profile
//   PATCH  /api/transporter/me/available       { available }  available now (switches itself off after some hours)
//   PATCH  /api/transporter/me/visibility      { status: active | hidden }
//   PATCH  /api/transporter/me/alerts          { requests, sound, whatsapp }
//   GET    /api/transporter/me/summary         counters of my pages (jobs, requests, offers, rating)
//   GET    /api/transporter/transporters       public list (filters, sort, pages, ?saved=true)
//   GET    /api/transporter/transporters/:id   public page (contact, ratings, reviews)
//   GET    /api/transporter/saved/ids          ids of the transporters I saved
//   PUT / DELETE /api/transporter/saved/:transporterId

import mongoose from "mongoose";

import TransporterProfile from "../models/TransporterProfile.js";
import TransporterSaved from "../models/TransporterSaved.js";
import TransportOffer from "../models/TransportOffer.js";
import TransportRequest from "../models/TransportRequest.js";
import TransportTrip from "../models/TransportTrip.js";
import TripBooking from "../models/TripBooking.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isHiddenForRequester, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { serviceReviewSummary } from "../../main/services/userReviews.js";
import { ratingsMap } from "../../main/services/reviews/reviewCore.js";
import { getUserWhatsApp } from "../../main/utils/whatsapp.js";
import { areaCondition, escapeRegex } from "../../main/utils/places.js";
import {
    CANCEL_REASONS,
    CONTACT_PREFERENCES,
    LIMITS,
    LOAD_SIZES,
    PRICE_UNITS,
    SERVICE_AREAS,
    TRANSPORT_EXTRAS,
    TRANSPORT_SERVICES,
    TRIP_LIMITS,
    TRIP_PICKUP,
    TRIP_PRICE_MODES,
    TRIP_SPACE,
    VEHICLE_FEATURES,
    VEHICLE_TYPES,
} from "../utils/transportOptions.js";
import { buildTransporterProfile, normalize } from "../utils/transportValidation.js";
import { whatsappAlertsEnabled } from "../services/transportExternalAlerts.js";

export const vehicleImages = createImageUpload({ folder: "multi-services/transporter-vehicles", field: "images", maxFiles: LIMITS.maxImages });

export const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || "")) && /^[a-f\d]{24}$/i.test(String(value));
export const sameUser = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Transporter not found." });

/** Available = switched on in the last hours. */
export const isAvailable = (profile, now = new Date()) =>
    Boolean(profile?.available && profile.availableAt && now.getTime() - new Date(profile.availableAt).getTime() < LIMITS.availableStaleHours * 3600000);

/* --------------------------------------------------
   Ratings (received as a transporter)
-------------------------------------------------- */

export const EMPTY_RATING = { average: 0, count: 0 };

/** Map(userId -> { average, count }) of the reviews received (shared reviews). */
export const ratingsFor = (userIds = [], role = "provider") => ratingsMap("transporter", userIds, role);

/* --------------------------------------------------
   Views
-------------------------------------------------- */

export const alertsView = (profile) => ({
    requests: profile?.alerts?.requests !== false,
    sound: profile?.alerts?.sound !== false,
    whatsapp: Boolean(profile?.alerts?.whatsapp),
});

/** Card / page view. No plate (only for the client of an accepted job), short last name. */
export function toTransporterView(profile, { owner = null, now = new Date(), mine = false, rating = null } = {}) {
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
        vehicle: {
            type: vehicle.type || "van",
            make: vehicle.make || "",
            model: vehicle.model || "",
            year: vehicle.year ?? null,
            capacityKg: vehicle.capacityKg || 0,
            volumeM3: vehicle.volumeM3 ?? null,
            features: vehicle.features || [],
            ...(mine ? { plate: vehicle.plate || "" } : {}),
        },
        images: (profile.images || []).map((image) => ({ path: image.path, ...(mine ? { filename: image.filename } : {}) })),
        services: profile.services || [],
        extras: profile.extras || [],
        helpers: profile.helpers || 0,
        price: { from: profile.price?.from ?? null, unit: profile.price?.unit || "trip" },
        available: isAvailable(profile, now),
        status: profile.status,
        completedJobs: profile.completedJobs || 0,
        rating: rating || { ...EMPTY_RATING },
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        ...(mine ? { switchedAvailable: Boolean(profile.available), availableAt: profile.availableAt, alerts: alertsView(profile), views: profile.views || 0 } : {}),
    };
}

/* --------------------------------------------------
   Options
-------------------------------------------------- */

export const getTransportOptions = (req, res) =>
    res.status(200).json({
        success: true,
        options: {
            vehicleTypes: VEHICLE_TYPES,
            vehicleFeatures: VEHICLE_FEATURES,
            services: TRANSPORT_SERVICES,
            extras: TRANSPORT_EXTRAS,
            serviceAreas: SERVICE_AREAS,
            contactPreferences: CONTACT_PREFERENCES,
            priceUnits: PRICE_UNITS,
            loadSizes: LOAD_SIZES,
            cancelReasons: CANCEL_REASONS,
            limits: LIMITS,
            trips: { priceModes: TRIP_PRICE_MODES, space: TRIP_SPACE, pickup: TRIP_PICKUP, limits: TRIP_LIMITS },
        },
    });

/* --------------------------------------------------
   My profile
-------------------------------------------------- */

const CONTACT_REQUIRED = "Verify your phone or WhatsApp number in Settings before publishing: clients need a way to reach you.";
const BLOCKED = "Your transporter profile was blocked by the team. Contact us if you think it is a mistake.";

export const getMyTransporterProfile = async (req, res) => {
    try {
        const [profile, user] = await Promise.all([
            TransporterProfile.findOne({ userId: req.user.userId }).lean(),
            User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean(),
        ]);
        const contact = user ? contactFromOwner(user) : null;
        const rating = profile ? (await ratingsFor([profile.userId])).get(String(profile.userId)) : null;
        return res.status(200).json({
            success: true,
            profile: toTransporterView(profile, { owner: user, mine: true, rating }),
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
        console.error("[Transporter] Mine error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your transporter profile." });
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

export const saveMyTransporterProfile = async (req, res) => {
    let uploaded = [];
    try {
        const body = readFormData(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildTransporterProfile(body);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        const { contactVerified } = contactFromOwner(user);
        if (!contactVerified.phone && !contactVerified.whatsapp) return res.status(400).json({ success: false, code: "CONTACT_REQUIRED", message: CONTACT_REQUIRED });

        let profile = await TransporterProfile.findOne({ userId: req.user.userId });
        if (profile?.status === "blocked") return res.status(403).json({ success: false, code: "TRANSPORTER_BLOCKED", message: BLOCKED });

        // Photos: the ones kept + the new files; the others are deleted after saving.
        const previous = (profile?.images || []).map((image) => ({ filename: image.filename, path: image.path }));
        const keep = new Set(data.keepImages);
        const kept = previous.filter((image) => keep.has(image.filename));
        const files = req.files || [];
        if (kept.length + files.length > LIMITS.maxImages) return badRequest(res, { images: `Add up to ${LIMITS.maxImages} photos of your vehicle.` });
        const dropped = previous.filter((image) => !kept.some((item) => item.filename === image.filename));
        if (files.length) uploaded = await vehicleImages.uploadImages(files);

        const { keepImages: _keep, ...fields } = data;
        if (!profile) profile = new TransporterProfile({ userId: req.user.userId });
        profile.set({ ...fields, images: [...kept, ...uploaded] });
        await profile.save();
        uploaded = [];
        if (dropped.length) vehicleImages.deleteImages(dropped).catch(() => {});

        const rating = (await ratingsFor([profile.userId])).get(String(profile.userId));
        return res.status(200).json({ success: true, profile: toTransporterView(profile.toObject(), { owner: user, mine: true, rating }) });
    } catch (error) {
        if (uploaded.length) await vehicleImages.deleteImages(uploaded);
        console.error("[Transporter] Save error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your transporter profile." });
    }
};

export const setMyAvailable = async (req, res) => {
    try {
        const available = req.body?.available === true || req.body?.available === "true";
        const profile = await TransporterProfile.findOne({ userId: req.user.userId }).select("status").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your transporter profile first." });
        if (available && profile.status === "blocked") return res.status(403).json({ success: false, code: "TRANSPORTER_BLOCKED", message: BLOCKED });
        if (available && profile.status !== "active") return res.status(400).json({ success: false, message: "Your profile is hidden: show it again to be available." });
        const now = new Date();
        await TransporterProfile.updateOne({ _id: profile._id }, { $set: { available, availableAt: available ? now : null } });
        return res.status(200).json({ success: true, available, availableAt: available ? now : null });
    } catch (error) {
        console.error("[Transporter] Available error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your availability." });
    }
};

export const setMyVisibility = async (req, res) => {
    try {
        const status = req.body?.status === "hidden" ? "hidden" : "active";
        const update = status === "hidden" ? { status, available: false } : { status };
        const profile = await TransporterProfile.findOneAndUpdate({ userId: req.user.userId, status: { $ne: "blocked" } }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) {
            if (await TransporterProfile.exists({ userId: req.user.userId, status: "blocked" })) return res.status(403).json({ success: false, code: "TRANSPORTER_BLOCKED", message: BLOCKED });
            return notFound(res);
        }
        return res.status(200).json({ success: true, status: profile.status });
    } catch (error) {
        console.error("[Transporter] Visibility error:", error);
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
        const profile = await TransporterProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your transporter profile first." });
        return res.status(200).json({ success: true, alerts: alertsView(profile) });
    } catch (error) {
        console.error("[Transporter] Alerts error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your alert settings." });
    }
};

/** Deleting the profile: photos and saves too. Requests and reviews stay (history of the clients). */
export async function removeTransporterProfile(profile) {
    if (!profile) return;
    await TransporterProfile.deleteOne({ _id: profile._id });
    await TransporterSaved.deleteMany({ transporterId: profile._id });
    await TransportOffer.updateMany({ transporterId: profile._id, status: "pending" }, { $set: { status: "withdrawn" } });
    // His return trips stop; bookings waiting are refused (accepted ones keep their job).
    await TransportTrip.updateMany({ transporterId: profile._id, status: { $in: ["open", "full"] } }, { $set: { status: "cancelled", repeatWeekly: false } });
    await TripBooking.updateMany({ transporterId: profile._id, status: "pending" }, { $set: { status: "refused", answer: "Trip cancelled", answeredAt: new Date() } });
    if (profile.images?.length) vehicleImages.deleteImages(profile.images).catch(() => {});
}

export const deleteMyTransporterProfile = async (req, res) => {
    try {
        const profile = await TransporterProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile) return notFound(res);
        await removeTransporterProfile(profile);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Transporter] Delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your transporter profile." });
    }
};

/** GET /me/summary — counters of my Transporter pages. */
export const getMySummary = async (req, res) => {
    try {
        const userId = req.user.userId;
        const profile = await TransporterProfile.findOne({ userId }).select("_id views").lean();
        const now = new Date();
        const [trips, receivedBookings, myBookings] = await Promise.all([
            profile ? TransportTrip.countDocuments({ transporterUserId: userId, status: { $in: ["open", "full"] }, departureAt: { $gt: new Date(now.getTime() - TRIP_LIMITS.maxFlexibleDays * 86400000) } }) : 0,
            profile ? TripBooking.countDocuments({ transporterUserId: userId, status: "pending" }) : 0,
            TripBooking.countDocuments({ clientId: userId, status: { $in: ["pending", "accepted"] } }),
        ]);
        const [requests, openRequests, saved, jobs, activeJobs, offers, rating] = await Promise.all([
            TransportRequest.countDocuments({ clientId: userId }),
            TransportRequest.countDocuments({ clientId: userId, status: "open" }),
            TransporterSaved.countDocuments({ userId }),
            profile ? TransportRequest.countDocuments({ transporterUserId: userId, jobStatus: "delivered" }) : 0,
            profile ? TransportRequest.countDocuments({ transporterUserId: userId, status: "accepted", jobStatus: { $in: ["accepted", "onTheWay", "loading", "onTheRoad"] } }) : 0,
            profile ? TransportOffer.countDocuments({ transporterUserId: userId, status: "pending" }) : 0,
            profile ? ratingsFor([userId]).then((map) => map.get(String(userId)) || { ...EMPTY_RATING }) : { ...EMPTY_RATING },
        ]);
        return res.status(200).json({
            success: true,
            counts: { requests, openRequests, saved, jobs, activeJobs, pendingOffers: offers, views: profile?.views || 0, trips, receivedBookings, myBookings },
            rating,
            hasProfile: Boolean(profile),
        });
    } catch (error) {
        console.error("[Transporter] Summary error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your counters." });
    }
};

/* --------------------------------------------------
   Public list
-------------------------------------------------- */

const MAX_LIMIT = 48;

/** MongoDB filter of the list (pure, tested). */
export function buildTransporterListQuery(query = {}, now = new Date()) {
    const filter = { status: "active" };
    const and = [];
    const city = String(query.city || "").trim().slice(0, 60);
    const toCity = String(query.toCity || "").trim().slice(0, 60);
    const area = String(query.area || "");

    if (city && toCity) {
        // From a city to another: intercity transporters of one of the two cities, going there (or anywhere).
        filter.serviceArea = { $in: ["intercity", "both"] };
        and.push({
            $or: [
                { baseCity: areaCondition(city), $or: [{ intercityCities: areaCondition(toCity) }, { intercityCities: { $size: 0 } }] },
                { baseCity: areaCondition(toCity), $or: [{ intercityCities: areaCondition(city) }, { intercityCities: { $size: 0 } }] },
            ],
        });
    } else if (city) {
        filter.baseCity = areaCondition(city);
        if (area === "city") filter.serviceArea = { $in: ["city", "both"] };
        if (area === "intercity") filter.serviceArea = { $in: ["intercity", "both"] };
    } else if (toCity) {
        filter.serviceArea = { $in: ["intercity", "both"] };
        and.push({ $or: [{ intercityCities: areaCondition(toCity) }, { intercityCities: { $size: 0 } }, { baseCity: areaCondition(toCity) }] });
    } else {
        if (area === "city") filter.serviceArea = { $in: ["city", "both"] };
        if (area === "intercity") filter.serviceArea = { $in: ["intercity", "both"] };
    }

    const types = String(query.vehicleType || "").split(",").filter((type) => VEHICLE_TYPES.includes(type));
    if (types.length) filter["vehicle.type"] = { $in: types };
    const minKg = Number(query.minKg);
    if (Number.isFinite(minKg) && minKg > 0) filter["vehicle.capacityKg"] = { $gte: Math.min(minKg, LIMITS.maxCapacityKg) };
    if (TRANSPORT_SERVICES.includes(query.service)) filter.services = query.service;
    const extras = String(query.extras || "").split(",").filter((extra) => TRANSPORT_EXTRAS.includes(extra));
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

export async function savedIdsOf(userId, { Model = TransporterSaved } = {}) {
    if (!userId) return new Set();
    const rows = await Model.find({ userId }).select("transporterId").lean();
    return new Set(rows.map((row) => String(row.transporterId)));
}

export const listTransporters = async (req, res) => {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const sort = LIST_SORTS[req.query.sort] || LIST_SORTS.available;
        const filter = buildTransporterListQuery(req.query, now);
        const viewerId = req.user?.userId || null;
        const saved = await savedIdsOf(viewerId);
        if (req.query.saved === "true" || req.query.saved === "1") {
            if (!viewerId) return res.status(200).json({ success: true, transporters: [], pagination: { page, limit, total: 0, totalPages: 1 } });
            filter._id = { $in: [...saved].map((id) => new mongoose.Types.ObjectId(id)) };
        }
        const match = await hideSuspended(filter);
        const fresh = new Date(now.getTime() - LIMITS.availableStaleHours * 3600000);

        const [result] = await TransporterProfile.aggregate([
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
            transporters: rows.map((row) => ({ ...toTransporterView(row, { owner: row.owner?.[0], now, rating: ratings.get(String(row.userId)) }), isSaved: saved.has(String(row._id)) })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Transporter] List error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the transporters." });
    }
};

/* --------------------------------------------------
   Public page
-------------------------------------------------- */

export const getTransporter = async (req, res) => {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile ID." });
        const profile = await TransporterProfile.findById(req.params.id).lean();
        if (!profile || (await isHiddenForRequester(profile.userId, req))) return notFound(res);
        const isOwner = sameUser(profile.userId, req.user?.userId);
        if (profile.status !== "active" && !isOwner && !(await isRequesterAdmin(req))) return notFound(res);

        const [owner, reviews, isSaved] = await Promise.all([
            User.findById(profile.userId).select(OWNER_CONTACT_FIELDS).lean(),
            serviceReviewSummary("transporter", profile.userId, { limit: 10 }),
            req.user?.userId ? TransporterSaved.exists({ userId: req.user.userId, transporterId: profile._id }) : null,
        ]);
        if (!owner) return notFound(res);
        if (!isOwner) TransporterProfile.updateOne({ _id: profile._id }, { $inc: { views: 1 } }).catch(() => {});
        const contact = contactFromOwner(owner);
        return res.status(200).json({
            success: true,
            transporter: {
                ...toTransporterView(profile, { owner, rating: { average: reviews.averageRating, count: reviews.totalReviews } }),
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
        console.error("[Transporter] Details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this transporter." });
    }
};

/* --------------------------------------------------
   Saved transporters (client)
-------------------------------------------------- */

export const listSavedIds = async (req, res) => {
    try {
        return res.status(200).json({ success: true, ids: [...(await savedIdsOf(req.user.userId))] });
    } catch (error) {
        console.error("[Transporter] Saved ids error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your saved transporters." });
    }
};

/** PUT /saved/:transporterId (save) — DELETE (remove) */
export const setSaved = async (req, res) => {
    try {
        if (!isId(req.params.transporterId)) return res.status(400).json({ success: false, message: "Invalid transporter." });
        if (req.method === "DELETE") {
            await TransporterSaved.deleteOne({ userId: req.user.userId, transporterId: req.params.transporterId });
            return res.status(200).json({ success: true, isSaved: false });
        }
        const profile = await TransporterProfile.findById(req.params.transporterId).select("userId status").lean();
        if (!profile || profile.status !== "active") return notFound(res);
        if (sameUser(profile.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own profile." });
        await TransporterSaved.updateOne(
            { userId: req.user.userId, transporterId: profile._id },
            { $setOnInsert: { userId: req.user.userId, transporterId: profile._id } },
            { upsert: true }
        );
        return res.status(200).json({ success: true, isSaved: true });
    } catch (error) {
        console.error("[Transporter] Save transporter error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your saved transporters." });
    }
};

/* --------------------------------------------------
   My activity (My transporter space): earnings and jobs
-------------------------------------------------- */

const DAY_MS = 86400000;
const startOfDay = (date) => {
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    return day;
};
const timeOf = (times, key) => (times instanceof Map ? times.get(key) : times?.[key]);

/** A transporter's own figures from his jobs and prices (pure, tested). */
export function transporterOwnStats({ jobs = [], offers = [], now = new Date() } = {}) {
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
        cancelledByMe: jobs.filter((job) => job.status === "cancelled" && job.cancelledBy === "transporter").length,
        days,
    };
}

export const getMyStats = async (req, res) => {
    try {
        const profile = await TransporterProfile.findOne({ userId: req.user.userId }).select("_id userId").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your transporter profile first." });
        const [jobs, offers, ratings] = await Promise.all([
            TransportRequest.find({ transporterUserId: profile.userId }).select("price kind status jobStatus cancelledBy statusTimes updatedAt createdAt").lean(),
            TransportOffer.find({ transporterId: profile._id }).select("status").lean(),
            ratingsFor([profile.userId]),
        ]);
        return res.status(200).json({ success: true, stats: { ...transporterOwnStats({ jobs, offers }), rating: ratings.get(String(profile.userId)) || { ...EMPTY_RATING } } });
    } catch (error) {
        console.error("[Transporter] Stats error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your statistics." });
    }
};
