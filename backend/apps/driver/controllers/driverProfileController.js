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
import DriverReview from "../models/DriverReview.js";
import SharedTrip from "../models/SharedTrip.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isHiddenForRequester, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { reviewSummary } from "../../main/services/userReviews.js";
import { CANCEL_REASONS, CAR_COLORS, CONTACT_PREFERENCES, LANGUAGES, LIMITS, SERVICE_AREAS } from "../utils/driverOptions.js";
import { buildDriverProfile, normalize } from "../utils/driverValidation.js";
import { cityRegex, cleanPoint, escapeRegex, roughPoint } from "../utils/geo.js";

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

export async function ratingsFor(userIds = [], { Model = DriverReview } = {}) {
    const ids = [...new Set(userIds.map(String))].filter(isId).map((id) => new mongoose.Types.ObjectId(id));
    if (!ids.length) return new Map();
    const rows = await Model.aggregate([
        { $match: { reviewedUser: { $in: ids }, role: "driver" } },
        { $group: { _id: "$reviewedUser", average: { $avg: "$rating" }, count: { $sum: 1 } } },
    ]);
    return new Map(rows.map((row) => [String(row._id), { average: Math.round(row.average * 10) / 10, count: row.count }]));
}

/* --------------------------------------------------
   Views
-------------------------------------------------- */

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
        ...(mine ? { switchedOnline: Boolean(profile.online), lastSeenAt: profile.lastSeenAt } : {}),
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
        const update = { online, lastSeenAt: new Date() };
        if (point) Object.assign(update, { location: point, locationUpdatedAt: new Date() });
        if (!online) Object.assign(update, { location: { lat: null, lng: null }, locationUpdatedAt: null });

        const profile = await DriverProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { new: true }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Publish your driver profile first." });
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
        const profile = await DriverProfile.findOneAndUpdate({ userId: req.user.userId }, { $set: update }, { new: true }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Driver profile not found." });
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
    if (city) filter.baseCity = cityRegex(city);

    const area = String(query.area || "");
    if (area === "city") filter.serviceArea = { $in: ["city", "both"] };
    if (area === "intercity") filter.serviceArea = { $in: ["intercity", "both"] };

    // Drives to this city (intercity drivers listing it, or every intercity driver when none listed).
    const toCity = String(query.toCity || "").trim().slice(0, 60);
    if (toCity) {
        filter.serviceArea = { $in: ["intercity", "both"] };
        and.push({ $or: [{ intercityCities: cityRegex(toCity) }, { intercityCities: { $size: 0 } }] });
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
        const match = await hideSuspended(buildDriverListQuery(req.query, now));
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
            drivers: rows.map((row) => toDriverView(row, { owner: row.owner?.[0], now, rating: ratings.get(String(row.userId)) })),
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
            reviewSummary(DriverReviewForDriver, profile.userId, { limit: 10 }),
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

// Reviews received as a driver only (clients' ratings), for the public page.
const DriverReviewForDriver = {
    aggregate: (pipeline) => DriverReview.aggregate([{ $match: { role: "driver" } }, ...pipeline]),
    find: (filter) => DriverReview.find({ ...filter, role: "driver" }),
};
