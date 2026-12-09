// backend/apps/restaurant/controllers/restaurantController.js
//
// Snack and restaurant pages (one per owner account), the directory, the
// map, the dish search and saved restaurants. Clients contact the restaurant
// directly (orders are not made in the app).
//   GET    /api/restaurant/options                  choices of the forms
//   GET    /api/restaurant/me                       my page + prefill + my account numbers
//   PUT    /api/restaurant/me                       publish / update (multipart: "data" JSON + gallery "images")
//   PUT    /api/restaurant/me/logo | /me/cover      one image ("image")
//   PUT    /api/restaurant/me/menu                  { menu: [{ id, name, dishes: [...] }] }
//   PUT    /api/restaurant/me/menu/dishes/:dishId/photo   one image ("image"), or { remove: true }
//   PATCH  /api/restaurant/me/visibility            { status: "active" | "hidden" }
//   DELETE /api/restaurant/me                       delete my page
//   GET    /api/restaurant/me/summary               counters for the menu
//   GET    /api/restaurant/restaurants              directory (q, city, cuisine, kind, mode, openNow, maxPrice, sort, page, ?saved=true)
//   GET    /api/restaurant/restaurants/map          places on the map ?lat&lng&radius | ?city
//   GET    /api/restaurant/restaurants/:id          public page with its menu
//   POST   /api/restaurant/restaurants/:id/contact  counts a click (and remembers a signed-in client)
//   GET    /api/restaurant/dishes                   dish search ?q&city&cuisine&maxPrice&page
//   GET    /api/restaurant/saved/ids ; PUT / DELETE /saved/:restaurantId

import mongoose from "mongoose";

import RestaurantProfile from "../models/RestaurantProfile.js";
import RestaurantSaved from "../models/RestaurantSaved.js";
import RestaurantVisit from "../models/RestaurantVisit.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isHiddenForRequester, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { ratingsMap, ratingSummary } from "../../main/services/reviews/reviewCore.js";
import { areaCondition, cleanPoint, distanceKm, escapeRegex } from "../../main/utils/places.js";
import { contactOf, hasReachableContact, moroccoClock, normalize, openNow, socialsOf, visibilityOf } from "../../main/utils/businessPage.js";
import { CONTACT_CHANNELS, CUISINES, LIMITS, PAYMENTS, RESTAURANT_KINDS, SERVICE_MODES, SOCIAL_NETWORKS } from "../utils/restaurantOptions.js";
import { buildMenu, buildRestaurantProfile, droppedDishPhotos } from "../utils/restaurantValidation.js";

export const galleryImages = createImageUpload({ folder: "multi-services/restaurant-images", field: "images", maxFiles: LIMITS.maxImages });
export const brandImage = createImageUpload({ folder: "multi-services/restaurant-brand", field: "image", maxFiles: 1 });
export const dishImage = createImageUpload({ folder: "multi-services/restaurant-dishes", field: "image", maxFiles: 1 });

export const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || "")) && /^[a-f\d]{24}$/i.test(String(value));
export const sameUser = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Restaurant not found." });
const NO_PAGE = "Publish your restaurant page first.";
const BLOCKED = "Your restaurant page was blocked by the team. Contact us if you think it is a mistake.";
const CONTACT_REQUIRED = "Show at least one way to reach you: a phone, WhatsApp, an email, a website or a social media page.";
const CHANNELS = ["call", "whatsapp", "email", "website", "social"];

export async function restaurantOfUser(userId, { lean = true } = {}) {
    if (!userId) return null;
    const query = RestaurantProfile.findOne({ ownerId: userId });
    return lean ? query.lean() : query;
}

export const ownsRestaurant = (restaurant, userId) => Boolean(restaurant && userId && sameUser(restaurant.ownerId, userId));
export const EMPTY_RATING = { average: 0, count: 0 };
export const ratingsFor = (userIds = []) => ratingsMap("restaurant", userIds, "provider");

/* --------------------------------------------------
   Views
-------------------------------------------------- */

const imageView = (image) => (image?.path ? { path: image.path } : null);

const dishView = (dish) => ({
    id: String(dish._id),
    name: dish.name,
    description: dish.description || "",
    price: dish.price ?? null,
    sizes: (dish.sizes || []).map((size) => ({ name: size.name, price: size.price })),
    photo: imageView(dish.photo),
    available: dish.available !== false,
});

export const menuView = (menu = []) => menu.map((section) => ({ id: String(section._id), name: section.name, dishes: (section.dishes || []).map(dishView) }));

/** Lowest price of the menu (dishes available), or null. */
export const priceFrom = (menu = []) =>
    menu.flatMap((section) => section.dishes || []).filter((dish) => dish.available !== false && dish.price != null).reduce((min, dish) => (min === null || dish.price < min ? dish.price : min), null);

/** Card / page view. The hidden contacts and counters only for the owner. */
export function toRestaurantView(profile, { now = new Date(), mine = false, compact = false, rating = null } = {}) {
    if (!profile) return null;
    const visibility = visibilityOf(profile);
    return {
        id: String(profile._id),
        ownerId: String(profile.ownerId),
        name: profile.name,
        kind: profile.kind,
        cuisines: profile.cuisines || [],
        tagline: profile.tagline || "",
        logo: imageView(profile.logo),
        cover: imageView(profile.cover),
        avgPrice: profile.avgPrice ?? null,
        priceFrom: priceFrom(profile.menu),
        services: { dineIn: Boolean(profile.services?.dineIn), takeaway: Boolean(profile.services?.takeaway), delivery: Boolean(profile.services?.delivery) },
        city: profile.city,
        address: profile.address || "",
        lat: profile.lat ?? null,
        lng: profile.lng ?? null,
        openNow: openNow(profile.hours || [], now),
        dishCount: profile.dishCount ?? (profile.menu || []).reduce((sum, section) => sum + (section.dishes || []).length, 0),
        rating: rating || { ...EMPTY_RATING },
        socials: socialsOf(profile),
        status: profile.status,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        ...(compact
            ? {}
            : {
                  description: profile.description || "",
                  delivery: profile.services?.delivery ? { fee: profile.delivery?.fee ?? null, minOrder: profile.delivery?.minOrder ?? null, area: profile.delivery?.area || "" } : null,
                  payments: profile.payments || [],
                  hours: (profile.hours || []).map((item) => ({ day: item.day, open: item.open, close: item.close })),
                  website: profile.website || "",
                  images: (profile.images || []).map((image) => ({ path: image.path, ...(mine ? { filename: image.filename } : {}) })),
                  menu: menuView(profile.menu),
              }),
        ...(mine
            ? {
                  email: profile.email || "",
                  businessPhone: profile.businessPhone || "",
                  contactVisibility: visibility,
                  views: profile.views || 0,
                  contactClicks: profile.contactClicks || 0,
              }
            : {}),
    };
}

/* --------------------------------------------------
   Options
-------------------------------------------------- */

export const getRestaurantOptions = (req, res) =>
    res.status(200).json({
        success: true,
        options: { kinds: RESTAURANT_KINDS, cuisines: CUISINES, serviceModes: SERVICE_MODES, payments: PAYMENTS, contactChannels: CONTACT_CHANNELS, socialNetworks: SOCIAL_NETWORKS, limits: LIMITS },
    });

/* --------------------------------------------------
   My page
-------------------------------------------------- */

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

export const getMyRestaurant = async (req, res) => {
    try {
        const [restaurant, user] = await Promise.all([restaurantOfUser(req.user.userId), User.findById(req.user.userId).select(`${OWNER_CONTACT_FIELDS} city`).lean()]);
        const account = user ? contactFromOwner(user) : null;
        const [saves, rating] = restaurant
            ? await Promise.all([RestaurantSaved.countDocuments({ restaurantId: restaurant._id }), ratingSummary("restaurant", restaurant.ownerId)])
            : [0, null];
        return res.status(200).json({
            success: true,
            restaurant: restaurant ? { ...toRestaurantView(restaurant, { mine: true, rating: rating && { average: rating.averageRating, count: rating.totalReviews } }), saves } : null,
            prefill: { city: user?.city || "" },
            account: account && { phone: account.phone, whatsappNumber: account.whatsappNumber, verified: account.contactVerified },
        });
    } catch (error) {
        console.error("[Restaurant] Mine error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your restaurant page." });
    }
};

export const saveMyRestaurant = async (req, res) => {
    let uploaded = [];
    try {
        const body = readFormData(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildRestaurantProfile(body);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (!hasReachableContact(contactOf(data, user))) return res.status(400).json({ success: false, code: "CONTACT_REQUIRED", message: CONTACT_REQUIRED, errors: { contact: CONTACT_REQUIRED } });

        let profile = await restaurantOfUser(req.user.userId, { lean: false });
        if (profile?.status === "blocked") return res.status(403).json({ success: false, code: "RESTAURANT_BLOCKED", message: BLOCKED });

        const previous = (profile?.images || []).map((image) => ({ filename: image.filename, path: image.path }));
        const keep = new Set(data.keepImages);
        const kept = previous.filter((image) => keep.has(image.filename));
        const files = req.files || [];
        if (kept.length + files.length > LIMITS.maxImages) return badRequest(res, { images: `Add up to ${LIMITS.maxImages} photos.` });
        const dropped = previous.filter((image) => !kept.some((item) => item.filename === image.filename));
        if (files.length) uploaded = await galleryImages.uploadImages(files);

        const { keepImages: _keep, ...fields } = data;
        if (!profile) profile = new RestaurantProfile({ ownerId: req.user.userId });
        profile.set({ ...fields, images: [...kept, ...uploaded] });
        await profile.save();
        uploaded = [];
        if (dropped.length) galleryImages.deleteImages(dropped).catch(() => {});
        return res.status(200).json({ success: true, restaurant: toRestaurantView(profile.toObject(), { mine: true }) });
    } catch (error) {
        if (uploaded.length) await galleryImages.deleteImages(uploaded).catch(() => {});
        console.error("[Restaurant] Save error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your restaurant page." });
    }
};

/** PUT /me/menu — the whole menu (sections and dishes). Photos are set one by one. */
export const saveMyMenu = async (req, res) => {
    try {
        const profile = await restaurantOfUser(req.user.userId, { lean: false });
        if (!profile) return res.status(404).json({ success: false, message: NO_PAGE });
        if (profile.status === "blocked") return res.status(403).json({ success: false, code: "RESTAURANT_BLOCKED", message: BLOCKED });
        const before = profile.toObject().menu || [];
        const { data, errors } = buildMenu(req.body?.menu, before);
        if (Object.keys(errors).length) return badRequest(res, errors);
        profile.menu = data;
        await profile.save();
        const removed = droppedDishPhotos(before, profile.toObject().menu);
        if (removed.length) dishImage.deleteImages(removed).catch(() => {});
        return res.status(200).json({ success: true, menu: menuView(profile.menu) });
    } catch (error) {
        console.error("[Restaurant] Menu error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your menu." });
    }
};

/** PUT /me/menu/dishes/:dishId/photo — one image ("image"), or { remove: true }. */
export const setDishPhoto = async (req, res) => {
    let uploaded = [];
    try {
        const profile = await restaurantOfUser(req.user.userId, { lean: false });
        if (!profile) return res.status(404).json({ success: false, message: NO_PAGE });
        const dish = (profile.menu || []).flatMap((section) => section.dishes || []).find((item) => String(item._id) === String(req.params.dishId));
        if (!dish) return res.status(404).json({ success: false, message: "Dish not found: save the menu first." });
        const remove = req.body?.remove === true || req.body?.remove === "true";
        if (!remove && !req.files?.length) return res.status(400).json({ success: false, message: "Add an image." });
        const old = dish.photo?.filename ? { filename: dish.photo.filename, path: dish.photo.path } : null;
        if (!remove) uploaded = await dishImage.uploadImages(req.files.slice(0, 1));
        dish.photo = remove ? null : uploaded[0];
        await profile.save();
        uploaded = [];
        if (old) dishImage.deleteImages([old]).catch(() => {});
        return res.status(200).json({ success: true, photo: imageView(dish.photo) });
    } catch (error) {
        if (uploaded.length) await dishImage.deleteImages(uploaded).catch(() => {});
        console.error("[Restaurant] Dish photo error:", error);
        return res.status(500).json({ success: false, message: "Unable to save the photo." });
    }
};

/** PUT /me/logo and /me/cover — one image ("image"), or { remove: true }. */
export const setBrandImage = (field) => async (req, res) => {
    let uploaded = [];
    try {
        const profile = await restaurantOfUser(req.user.userId, { lean: false });
        if (!profile) return res.status(404).json({ success: false, message: NO_PAGE });
        const old = profile[field]?.filename ? { filename: profile[field].filename, path: profile[field].path } : null;
        const remove = req.body?.remove === true || req.body?.remove === "true";
        if (!remove && !req.files?.length) return res.status(400).json({ success: false, message: "Add an image." });
        if (!remove) uploaded = await brandImage.uploadImages(req.files.slice(0, 1));
        profile[field] = remove ? null : uploaded[0];
        await profile.save();
        uploaded = [];
        if (old) brandImage.deleteImages([old]).catch(() => {});
        return res.status(200).json({ success: true, [field]: imageView(profile[field]) });
    } catch (error) {
        if (uploaded.length) await brandImage.deleteImages(uploaded).catch(() => {});
        console.error(`[Restaurant] ${field} error:`, error);
        return res.status(500).json({ success: false, message: "Unable to save the image." });
    }
};

export const setMyVisibility = async (req, res) => {
    try {
        const status = req.body?.status === "hidden" ? "hidden" : "active";
        const profile = await restaurantOfUser(req.user.userId);
        if (!profile) return res.status(404).json({ success: false, message: NO_PAGE });
        if (profile.status === "blocked") return res.status(403).json({ success: false, code: "RESTAURANT_BLOCKED", message: BLOCKED });
        await RestaurantProfile.updateOne({ _id: profile._id }, { $set: { status } });
        return res.status(200).json({ success: true, status });
    } catch (error) {
        console.error("[Restaurant] Visibility error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the visibility." });
    }
};

/** Deleting the page: images and saves too. Visits and reviews stay (history of the clients). */
export async function removeRestaurantProfile(profile) {
    if (!profile) return;
    await RestaurantProfile.deleteOne({ _id: profile._id });
    await RestaurantSaved.deleteMany({ restaurantId: profile._id });
    await RestaurantVisit.deleteMany({ restaurantId: profile._id, servedAt: null });
    const images = [...(profile.images || []), profile.logo, profile.cover].filter((image) => image?.filename);
    if (images.length) galleryImages.deleteImages(images).catch(() => {});
    const dishes = (profile.menu || []).flatMap((section) => section.dishes || []).map((dish) => dish.photo).filter((photo) => photo?.filename);
    if (dishes.length) dishImage.deleteImages(dishes).catch(() => {});
}

export const deleteMyRestaurant = async (req, res) => {
    try {
        const profile = await restaurantOfUser(req.user.userId);
        if (!profile) return res.status(404).json({ success: false, message: NO_PAGE });
        await removeRestaurantProfile(profile);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Restaurant] Delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your restaurant page." });
    }
};

/** GET /me/summary — counters for the menu of the service. */
export const getMySummary = async (req, res) => {
    try {
        const userId = req.user.userId;
        const since = new Date(Date.now() - LIMITS.contactDays * 86400000);
        const [restaurant, saved] = await Promise.all([restaurantOfUser(userId), RestaurantSaved.countDocuments({ userId })]);
        const waiting = restaurant ? await RestaurantVisit.countDocuments({ restaurantId: restaurant._id, servedAt: null, dismissedAt: null, contactedAt: { $gte: since } }) : 0;
        return res.status(200).json({ success: true, counts: { saved, waitingClients: waiting, views: restaurant?.views || 0, contactClicks: restaurant?.contactClicks || 0 }, hasRestaurant: Boolean(restaurant) });
    } catch (error) {
        console.error("[Restaurant] Summary error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your counters." });
    }
};

/* --------------------------------------------------
   Directory
-------------------------------------------------- */

const MAX_LIMIT = 48;
const yesParam = (value) => value === "true" || value === "1";
const words = (value) =>
    normalize(value || "")
        .trim()
        .slice(0, 80)
        .split(/\s+/)
        .filter((word) => word.length > 1)
        .slice(0, 6);

/** MongoDB filter of the directory (pure, tested). q searches the name, cuisines, menu sections and dishes. */
export function buildRestaurantListQuery(query = {}, now = new Date()) {
    const filter = { status: "active" };
    const city = String(query.city || "").trim().slice(0, 60);
    if (city) filter.city = areaCondition(city);
    if (CUISINES.includes(query.cuisine)) filter.cuisines = query.cuisine;
    const kinds = String(query.kind || "").split(",").filter((kind) => RESTAURANT_KINDS.includes(kind));
    if (kinds.length) filter.kind = { $in: kinds };
    if (SERVICE_MODES.includes(query.mode)) filter[`services.${query.mode}`] = true;
    const maxPrice = Number(query.maxPrice);
    if (Number.isFinite(maxPrice) && maxPrice > 0) filter.avgPrice = { $lte: maxPrice };
    if (yesParam(query.onMap)) filter.lat = { $ne: null };
    if (yesParam(query.openNow)) {
        const clock = moroccoClock(now);
        const hour = `${String(Math.floor(clock.minutes / 60)).padStart(2, "0")}:${String(clock.minutes % 60).padStart(2, "0")}`;
        filter.hours = { $elemMatch: { day: clock.day, open: { $lte: hour }, close: { $gt: hour } } };
    }
    const list = words(query.q);
    if (list.length) filter.$and = list.map((word) => ({ searchText: { $regex: escapeRegex(word) } }));
    return filter;
}

const LIST_SORTS = {
    relevance: { views: -1, updatedAt: -1, _id: -1 },
    newest: { createdAt: -1, _id: -1 },
    cheapest: { hasPrice: -1, avgPrice: 1, _id: 1 },
    name: { name: 1, _id: 1 },
};

export async function savedIdsOf(userId) {
    if (!userId) return new Set();
    const rows = await RestaurantSaved.find({ userId }).select("restaurantId").lean();
    return new Set(rows.map((row) => String(row.restaurantId)));
}

export const listRestaurants = async (req, res) => {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const sort = LIST_SORTS[req.query.sort] || LIST_SORTS.relevance;
        const filter = buildRestaurantListQuery(req.query, now);
        const viewerId = req.user?.userId || null;
        const saved = await savedIdsOf(viewerId);
        if (yesParam(req.query.saved)) {
            if (!viewerId) return res.status(200).json({ success: true, restaurants: [], pagination: { page, limit, total: 0, totalPages: 1 } });
            filter._id = { $in: [...saved].map((id) => new mongoose.Types.ObjectId(id)) };
        }
        const match = await hideSuspended(filter, "ownerId");
        const [result] = await RestaurantProfile.aggregate([
            { $match: match },
            { $addFields: { hasPrice: { $cond: [{ $gt: ["$avgPrice", 0] }, 1, 0] } } },
            { $sort: sort },
            { $facet: { items: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { searchText: 0 } }], total: [{ $count: "count" }] } },
        ]);
        const rows = result?.items || [];
        const total = result?.total?.[0]?.count || 0;
        const ratings = await ratingsFor(rows.map((row) => row.ownerId));
        return res.status(200).json({
            success: true,
            restaurants: rows.map((row) => ({ ...toRestaurantView(row, { now, compact: true, rating: ratings.get(String(row.ownerId)) }), isSaved: saved.has(String(row._id)) })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Restaurant] List error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the restaurants." });
    }
};

/* --------------------------------------------------
   Map
-------------------------------------------------- */

const MAP_LIMIT = 400;
const MAP_RADIUS = { default: 5, max: 40 };

export const listRestaurantMap = async (req, res) => {
    try {
        const now = new Date();
        const point = cleanPoint({ lat: req.query.lat, lng: req.query.lng });
        const radiusKm = Math.min(MAP_RADIUS.max, Math.max(1, Number(req.query.radius) || MAP_RADIUS.default));
        const city = String(req.query.city || "").trim().slice(0, 60);
        if (!point && !city) return res.status(200).json({ success: true, markers: [] });
        const filter = buildRestaurantListQuery({ cuisine: req.query.cuisine, mode: req.query.mode, openNow: req.query.openNow, q: req.query.q, city: point ? "" : city }, now);
        filter.lat = { $ne: null };
        if (point) {
            const dLat = radiusKm / 111;
            const dLng = radiusKm / (111 * Math.cos((point.lat * Math.PI) / 180));
            filter.lat = { $gte: point.lat - dLat, $lte: point.lat + dLat };
            filter.lng = { $gte: point.lng - dLng, $lte: point.lng + dLng };
        }
        const rows = await RestaurantProfile.find(await hideSuspended(filter, "ownerId")).select("-searchText -menu.dishes.description").limit(MAP_LIMIT).lean();
        const ratings = await ratingsFor(rows.map((row) => row.ownerId));
        const markers = rows
            .map((row) => {
                const distance = point ? distanceKm(point, row) : null;
                return { key: String(row._id), lat: row.lat, lng: row.lng, distanceKm: distance, restaurant: toRestaurantView(row, { now, compact: true, rating: ratings.get(String(row.ownerId)) }) };
            })
            .filter((marker) => !point || marker.distanceKm <= radiusKm)
            .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
        return res.status(200).json({ success: true, center: point, radiusKm: point ? radiusKm : null, markers });
    } catch (error) {
        console.error("[Restaurant] Map error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the map." });
    }
};

/* --------------------------------------------------
   Dish search: "tacos" -> the dishes and their prices everywhere
-------------------------------------------------- */

const DISH_LIMIT = 30;

export const searchDishes = async (req, res) => {
    try {
        const list = words(req.query.q);
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        if (!list.length) return res.status(200).json({ success: true, dishes: [], pagination: { page, limit: DISH_LIMIT, total: 0, totalPages: 1 } });
        const base = buildRestaurantListQuery({ city: req.query.city, cuisine: req.query.cuisine, mode: req.query.mode, openNow: req.query.openNow, q: req.query.q });
        const match = await hideSuspended(base, "ownerId");
        // Accent-insensitive enough: each word against the dish name, its description or its section.
        const dishMatch = list.map((word) => ({
            $or: [{ "dish.name": { $regex: escapeRegex(word), $options: "i" } }, { "dish.description": { $regex: escapeRegex(word), $options: "i" } }, { "section.name": { $regex: escapeRegex(word), $options: "i" } }],
        }));
        const maxPrice = Number(req.query.maxPrice);
        const [result] = await RestaurantProfile.aggregate([
            { $match: match },
            { $project: { name: 1, ownerId: 1, kind: 1, cuisines: 1, city: 1, address: 1, lat: 1, lng: 1, logo: 1, hours: 1, services: 1, menu: 1 } },
            { $unwind: "$menu" },
            { $unwind: "$menu.dishes" },
            { $project: { restaurant: "$$ROOT", section: "$menu", dish: "$menu.dishes" } },
            { $match: { $and: dishMatch, "dish.available": { $ne: false }, ...(Number.isFinite(maxPrice) && maxPrice > 0 ? { "dish.price": { $lte: maxPrice } } : {}) } },
            { $sort: { "dish.price": 1, _id: 1 } },
            { $facet: { items: [{ $skip: (page - 1) * DISH_LIMIT }, { $limit: DISH_LIMIT }], total: [{ $count: "count" }] } },
        ]);
        const rows = result?.items || [];
        const total = result?.total?.[0]?.count || 0;
        const now = new Date();
        return res.status(200).json({
            success: true,
            dishes: rows.map((row) => ({
                ...dishView(row.dish),
                section: row.section?.name || "",
                restaurant: { id: String(row.restaurant._id), name: row.restaurant.name, kind: row.restaurant.kind, city: row.restaurant.city, address: row.restaurant.address || "", logo: imageView(row.restaurant.logo), openNow: openNow(row.restaurant.hours || [], now), services: row.restaurant.services || {} },
            })),
            pagination: { page, limit: DISH_LIMIT, total, totalPages: Math.max(1, Math.ceil(total / DISH_LIMIT)) },
        });
    } catch (error) {
        console.error("[Restaurant] Dish search error:", error);
        return res.status(500).json({ success: false, message: "Unable to search the dishes." });
    }
};

/* --------------------------------------------------
   Public page
-------------------------------------------------- */

export const getRestaurant = async (req, res) => {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid restaurant." });
        const profile = await RestaurantProfile.findById(req.params.id).lean();
        if (!profile || (await isHiddenForRequester(profile.ownerId, req))) return notFound(res);
        const isOwner = ownsRestaurant(profile, req.user?.userId);
        if (profile.status !== "active" && !isOwner && !(await isRequesterAdmin(req))) return notFound(res);
        const [owner, isSaved, summary, served] = await Promise.all([
            User.findById(profile.ownerId).select(OWNER_CONTACT_FIELDS).lean(),
            req.user?.userId ? RestaurantSaved.exists({ userId: req.user.userId, restaurantId: profile._id }) : null,
            ratingSummary("restaurant", profile.ownerId),
            req.user?.userId && !isOwner ? RestaurantVisit.findOne({ restaurantId: profile._id, clientId: req.user.userId, servedAt: { $ne: null }, rated: false }).select("_id").lean() : null,
        ]);
        if (!owner) return notFound(res);
        if (!isOwner) RestaurantProfile.updateOne({ _id: profile._id }, { $inc: { views: 1 } }).catch(() => {});
        return res.status(200).json({
            success: true,
            restaurant: {
                ...toRestaurantView(profile, { rating: { average: summary.averageRating, count: summary.totalReviews } }),
                isOwner,
                isSaved: Boolean(isSaved),
                contact: contactOf(profile, owner),
                // A visit the restaurant confirmed that this client can rate now.
                visitToRate: served ? String(served._id) : null,
            },
        });
    } catch (error) {
        console.error("[Restaurant] Details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this restaurant." });
    }
};

/**
 * Pure: the visit to write when a signed-in client contacts a restaurant.
 * Returns { filter, update } for an upsert of his open visit (not served yet).
 */
export function visitUpsert(restaurant, clientId, channel, now = new Date()) {
    return {
        filter: { restaurantId: restaurant._id, clientId, servedAt: null },
        update: {
            $set: { ownerId: restaurant.ownerId, channel: CHANNELS.includes(channel) ? channel : "", contactedAt: now, dismissedAt: null },
            $inc: { contacts: 1 },
            $setOnInsert: { restaurantId: restaurant._id, clientId, rated: false },
        },
    };
}

/** POST /restaurants/:id/contact { channel } — a visitor clicked call / WhatsApp / email / site / social. */
export const countContact = async (req, res) => {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const profile = await RestaurantProfile.findById(req.params.id).select("ownerId status").lean();
        if (!profile || ownsRestaurant(profile, req.user?.userId)) return res.status(200).json({ success: true });
        await RestaurantProfile.updateOne({ _id: profile._id }, { $inc: { contactClicks: 1 } });
        if (req.user?.userId) {
            const { filter, update } = visitUpsert(profile, req.user.userId, req.body?.channel);
            await RestaurantVisit.updateOne(filter, update, { upsert: true });
        }
        return res.status(200).json({ success: true });
    } catch {
        return res.status(200).json({ success: true });
    }
};

/* --------------------------------------------------
   Saved restaurants
-------------------------------------------------- */

export const listSavedIds = async (req, res) => {
    try {
        return res.status(200).json({ success: true, ids: [...(await savedIdsOf(req.user.userId))] });
    } catch (error) {
        console.error("[Restaurant] Saved ids error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your saved restaurants." });
    }
};

export const setSaved = async (req, res) => {
    try {
        if (!isId(req.params.restaurantId)) return res.status(400).json({ success: false, message: "Invalid restaurant." });
        if (req.method === "DELETE") {
            await RestaurantSaved.deleteOne({ userId: req.user.userId, restaurantId: req.params.restaurantId });
            return res.status(200).json({ success: true, isSaved: false });
        }
        const profile = await RestaurantProfile.findById(req.params.restaurantId).select("ownerId status").lean();
        if (!profile || profile.status !== "active") return notFound(res);
        if (ownsRestaurant(profile, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own restaurant." });
        await RestaurantSaved.updateOne({ userId: req.user.userId, restaurantId: profile._id }, { $setOnInsert: { userId: req.user.userId, restaurantId: profile._id } }, { upsert: true });
        return res.status(200).json({ success: true, isSaved: true });
    } catch (error) {
        console.error("[Restaurant] Save restaurant error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your saved restaurants." });
    }
};
