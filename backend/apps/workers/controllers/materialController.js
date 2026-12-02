// backend/apps/workers/controllers/materialController.js
//
// Material market (Daily worker): tools, machines and leftover materials,
// new or used, for sale and / or rent. Anyone signed in can publish.
//
// Contact is "request first": a buyer sends a buy / rent request; when the
// seller accepts, both see each other's phone / WhatsApp, and the buyer sees
// the address and map link. Before that, only the city and neighborhood show.
//
//   GET    /materials/options               categories and choices
//   GET    /materials                       market (q, category, mode, condition, city, delivery, maxPrice, sort, page, limit)
//   GET    /materials/mine                  my listings (+ pending request counts)
//   GET    /materials/requests/mine         requests I sent (+ seller contact when accepted)
//   GET    /materials/:id                   listing; owner: + requests; buyer: + his request
//   POST   /materials                       publish (multipart: data + up to 8 images)
//   PATCH  /materials/:id                   edit (data.keepImages: paths kept)
//   PATCH  /materials/:id/status            { status }
//   DELETE /materials/:id
//   POST   /materials/:id/requests          { kind, quantity, startDate, duration, delivery, message }
//   PATCH  /materials/:id/requests/:rid     { action: accept | decline } (seller), { action: cancel } (buyer)

import mongoose from "mongoose";

import WorkerMaterial from "../models/WorkerMaterial.js";
import WorkerMaterialRequest from "../models/WorkerMaterialRequest.js";
import WorkerProfile from "../models/WorkerProfile.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isPublisherSuspended, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import {
    CATEGORY_IDS,
    CONDITIONS,
    MATERIAL_TRANSITIONS,
    MAX_LISTINGS,
    MAX_NEW_PER_DAY,
    MAX_PHOTOS,
    MAX_REQUESTS_PER_DAY,
    PUBLIC_STATUSES,
    materialOptions,
} from "../utils/materialOptions.js";
import { buildMaterial, buildMaterialRequest, requestTotal } from "../utils/materialValidation.js";
import { canMove } from "../utils/jobValidation.js";
import { escapeRegex, normalize } from "../utils/workerValidation.js";
import { notifyMaterialAnswer, notifyMaterialCancelled, notifyMaterialUnavailable, notifyNewMaterialRequest } from "../services/materialNotifier.js";
import { recordView } from "./statsTrackingController.js";

export const materialImages = createImageUpload({ folder: "multi-services/worker-materials", field: "images", maxFiles: MAX_PHOTOS });

const isId = (value) => /^[a-f\d]{24}$/i.test(String(value || "")) && mongoose.Types.ObjectId.isValid(String(value));
const same = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors, message = "Please check the highlighted fields.") => res.status(400).json({ success: false, message, errors });
const ioOf = (req) => req.app?.get?.("io");
const inBackground = (label, promise) => promise.catch((error) => console.error(`[Workers] ${label}:`, error));
const SELLER_FIELDS = "firstName lastName profileImage";
const CONTACT_REQUIRED = "Verify your phone or WhatsApp number in Settings first: it is shared when a request is accepted.";

const contactOf = (user) => {
    const contact = contactFromOwner(user);
    return {
        phone: contact.contactVerified.phone ? contact.phone : "",
        whatsappNumber: contact.contactVerified.whatsapp ? contact.whatsappNumber : "",
    };
};
const hasContact = (user) => {
    const { contactVerified } = contactFromOwner(user);
    return contactVerified.phone || contactVerified.whatsapp;
};
const person = (user, { full = false, contact = null } = {}) =>
    user
        ? {
              id: String(user._id),
              firstName: user.firstName || "",
              lastName: full ? user.lastName || "" : user.lastName ? `${String(user.lastName).charAt(0)}.` : "",
              profileImage: user.profileImage || "",
              ...(contact ? { contact } : {}),
          }
        : null;

/** A listing as pages see it. Address and map link only when `full`. */
export function toMaterialView(material, { full = false, seller = null, counts = null, myRequest = null, requests = null, workerProfileId = "" } = {}) {
    if (!material) return null;
    return {
        id: String(material._id),
        userId: String(material.userId),
        title: material.title,
        description: material.description || "",
        category: material.category,
        customCategory: material.customCategory || "",
        brand: material.brand || "",
        model: material.model || "",
        condition: material.condition,
        quantity: material.quantity || 1,
        priceFor: material.priceFor || "unit",
        forSale: {
            enabled: Boolean(material.forSale?.enabled),
            price: material.forSale?.price ?? null,
            negotiable: Boolean(material.forSale?.negotiable),
        },
        forRent: {
            enabled: Boolean(material.forRent?.enabled),
            price: material.forRent?.price ?? null,
            unit: material.forRent?.unit || "day",
            deposit: material.forRent?.deposit ?? null,
            minDuration: material.forRent?.minDuration || 1,
        },
        delivery: { mode: material.delivery?.mode || "pickup", fee: material.delivery?.fee ?? null, note: material.delivery?.note || "" },
        city: material.city,
        neighborhood: material.neighborhood || "",
        address: full ? material.address || "" : "",
        mapLink: full ? material.mapLink || "" : "",
        hasPrivateLocation: Boolean(material.address || material.mapLink),
        images: (material.images || []).map((image) => ({ path: image.path })),
        status: material.status,
        statusChangedAt: material.statusChangedAt,
        views: material.views || 0,
        createdAt: material.createdAt,
        updatedAt: material.updatedAt,
        seller,
        ...(workerProfileId ? { workerProfileId } : {}),
        ...(counts ? { counts } : {}),
        ...(myRequest ? { myRequest } : {}),
        ...(requests ? { requests } : {}),
    };
}

export function toMaterialRequestView(request, material, { requester = null, seller = null } = {}) {
    if (!request) return null;
    return {
        id: String(request._id),
        materialId: String(request.materialId),
        kind: request.kind,
        quantity: request.quantity || 1,
        startDate: request.startDate,
        duration: request.duration,
        delivery: Boolean(request.delivery),
        message: request.message || "",
        status: request.status,
        total: requestTotal(material, request),
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
        answeredAt: request.answeredAt,
        ...(requester ? { requester } : {}),
        ...(seller ? { seller } : {}),
    };
}

export function readMaterialBody(req) {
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

/* --------------------------------------------------
   Options and market
-------------------------------------------------- */

export const getMaterialOptions = (req, res) => res.status(200).json({ success: true, options: materialOptions() });

/** Market filter from the query (pure, tested). */
export function marketFilter(query = {}) {
    const filter = { status: { $in: PUBLIC_STATUSES } };
    const and = [];

    const words = normalize(query.q || "")
        .trim()
        .slice(0, 80)
        .split(/\s+/)
        .filter((word) => word.length > 1)
        .slice(0, 6);
    words.forEach((word) => and.push({ searchText: { $regex: escapeRegex(word) } }));

    if (CATEGORY_IDS.has(String(query.category || ""))) filter.category = String(query.category);
    const conditions = String(query.condition || "")
        .split(",")
        .filter((value) => CONDITIONS.includes(value));
    if (conditions.length) filter.condition = { $in: conditions };
    const city = String(query.city || "").trim().slice(0, 60);
    if (city) filter.city = { $regex: `^${escapeRegex(city)}$`, $options: "i" };
    if (query.delivery === "1" || query.delivery === "true") filter["delivery.mode"] = { $ne: "pickup" };

    const mode = String(query.mode || "");
    if (mode === "sale") filter["forSale.enabled"] = true;
    if (mode === "rent") filter["forRent.enabled"] = true;

    const maxPrice = Number(query.maxPrice);
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
        if (mode === "sale") filter["forSale.price"] = { $lte: maxPrice };
        else if (mode === "rent") filter["forRent.price"] = { $lte: maxPrice };
        else and.push({ $or: [{ "forSale.enabled": true, "forSale.price": { $lte: maxPrice } }, { "forRent.enabled": true, "forRent.price": { $lte: maxPrice } }] });
    }

    if (and.length) filter.$and = and;
    return filter;
}

export async function listMaterials(req, res) {
    try {
        const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 24));
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const match = await hideSuspended(marketFilter(req.query));
        const mode = String(req.query.mode || "");
        const priceField = mode === "rent" ? "$forRent.price" : mode === "sale" ? "$forSale.price" : { $ifNull: ["$forSale.price", "$forRent.price"] };
        const sort = { priceAsc: { sortPrice: 1, createdAt: -1 }, priceDesc: { sortPrice: -1, createdAt: -1 } }[req.query.sort] || { createdAt: -1 };

        const [result] = await WorkerMaterial.aggregate([
            { $match: match },
            { $addFields: { sortPrice: priceField } },
            { $sort: sort },
            { $facet: { items: [{ $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: "count" }] } },
        ]);
        const items = result?.items || [];
        const sellers = await User.find({ _id: { $in: [...new Set(items.map((item) => String(item.userId)))] } })
            .select(SELLER_FIELDS)
            .lean();
        const sellerOf = new Map(sellers.map((seller) => [String(seller._id), seller]));
        const total = result?.total?.[0]?.count || 0;

        return res.status(200).json({
            success: true,
            items: items.map((item) => toMaterialView(item, { seller: person(sellerOf.get(String(item.userId))) })),
            total,
            page,
            pages: Math.max(1, Math.ceil(total / limit)),
        });
    } catch (error) {
        console.error("[Workers] Materials list error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the material market." });
    }
}

export async function listMyMaterials(req, res) {
    try {
        const materials = await WorkerMaterial.find({ userId: req.user.userId }).sort({ createdAt: -1 }).lean();
        const rows = materials.length
            ? await WorkerMaterialRequest.aggregate([
                  { $match: { materialId: { $in: materials.map((material) => material._id) } } },
                  { $group: { _id: { materialId: "$materialId", status: "$status" }, count: { $sum: 1 } } },
              ])
            : [];
        const countsOf = new Map();
        rows.forEach((row) => {
            const key = String(row._id.materialId);
            countsOf.set(key, { ...(countsOf.get(key) || { pending: 0, accepted: 0 }), [row._id.status]: row.count });
        });
        return res.status(200).json({
            success: true,
            items: materials.map((material) => toMaterialView(material, { full: true, counts: countsOf.get(String(material._id)) || { pending: 0, accepted: 0 } })),
        });
    } catch (error) {
        console.error("[Workers] My materials error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your material." });
    }
}

export async function listMyMaterialRequests(req, res) {
    try {
        const requests = await WorkerMaterialRequest.find({ requesterId: req.user.userId }).sort({ updatedAt: -1 }).limit(200).lean();
        const materials = await WorkerMaterial.find({ _id: { $in: requests.map((request) => request.materialId) } }).lean();
        const materialOf = new Map(materials.map((material) => [String(material._id), material]));
        const sellers = await User.find({ _id: { $in: [...new Set(materials.map((material) => String(material.userId)))] } })
            .select(OWNER_CONTACT_FIELDS)
            .lean();
        const sellerOf = new Map(sellers.map((seller) => [String(seller._id), seller]));

        const items = requests
            .filter((request) => materialOf.has(String(request.materialId)))
            .map((request) => {
                const material = materialOf.get(String(request.materialId));
                const accepted = request.status === "accepted";
                const seller = sellerOf.get(String(material.userId));
                return {
                    ...toMaterialRequestView(request, material, { seller: person(seller, { full: accepted, contact: accepted ? contactOf(seller) : null }) }),
                    material: toMaterialView(material, { full: accepted }),
                };
            });
        return res.status(200).json({ success: true, items });
    } catch (error) {
        console.error("[Workers] My material requests error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your requests." });
    }
}

/* --------------------------------------------------
   One listing
-------------------------------------------------- */

export async function getMaterial(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid listing ID." });
        const material = await WorkerMaterial.findById(req.params.id).lean();
        if (!material) return res.status(404).json({ success: false, message: "Listing not found." });

        const viewerId = req.user?.userId || null;
        const owner = same(viewerId, material.userId);
        const admin = !owner && viewerId ? await isRequesterAdmin(req) : false;
        if (!owner && !admin) {
            if (!PUBLIC_STATUSES.includes(material.status) && material.status !== "sold") {
                return res.status(404).json({ success: false, message: "Listing not found." });
            }
            if (await isPublisherSuspended(material.userId)) return res.status(404).json({ success: false, message: "Listing not found." });
        }

        const [sellerUser, profile] = await Promise.all([
            User.findById(material.userId).select(OWNER_CONTACT_FIELDS).lean(),
            WorkerProfile.findOne({ userId: material.userId, status: "active" }).select("_id").lean(),
        ]);
        const workerProfileId = profile ? String(profile._id) : "";

        // Seller: his listing with every request (contact of the accepted ones).
        if (owner || admin) {
            const requests = await WorkerMaterialRequest.find({ materialId: material._id }).sort({ createdAt: -1 }).lean();
            const requesters = await User.find({ _id: { $in: requests.map((request) => request.requesterId) } })
                .select(OWNER_CONTACT_FIELDS)
                .lean();
            const requesterOf = new Map(requesters.map((user) => [String(user._id), user]));
            if (owner) {
                const unread = requests.filter((request) => request.status === "pending" && !request.readAt).map((request) => request._id);
                if (unread.length) await WorkerMaterialRequest.updateMany({ _id: { $in: unread } }, { $set: { readAt: new Date() } });
            }
            // Pending first, then accepted, then the rest.
            const rank = { pending: 0, accepted: 1, declined: 2, cancelled: 3 };
            requests.sort((a, b) => rank[a.status] - rank[b.status] || new Date(b.createdAt) - new Date(a.createdAt));
            return res.status(200).json({
                success: true,
                role: owner ? "owner" : "admin",
                material: toMaterialView(material, {
                    full: true,
                    seller: person(sellerUser, { full: true }),
                    workerProfileId,
                    requests: requests.map((request) => {
                        const user = requesterOf.get(String(request.requesterId));
                        const accepted = request.status === "accepted";
                        return toMaterialRequestView(request, material, { requester: person(user, { full: accepted, contact: accepted ? contactOf(user) : null }) });
                    }),
                }),
            });
        }

        // Visitor / buyer
        const mine = viewerId ? await WorkerMaterialRequest.findOne({ materialId: material._id, requesterId: viewerId }).lean() : null;
        const accepted = mine?.status === "accepted";
        if (!viewerId || !mine) await WorkerMaterial.updateOne({ _id: material._id }, { $inc: { views: 1 } });
        // Daily worker › Statistics (owners and bots are not counted).
        recordView(req, "material", material);

        return res.status(200).json({
            success: true,
            role: viewerId ? "buyer" : "visitor",
            material: toMaterialView(material, {
                full: accepted,
                seller: person(sellerUser, { full: accepted, contact: accepted ? contactOf(sellerUser) : null }),
                workerProfileId,
                myRequest: mine ? toMaterialRequestView(mine, material) : null,
            }),
        });
    } catch (error) {
        console.error("[Workers] Material details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this listing." });
    }
}

/* --------------------------------------------------
   Publish / edit / status / delete
-------------------------------------------------- */

export async function createMaterial(req, res) {
    let images = [];
    try {
        const body = readMaterialBody(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildMaterial(body);
        const files = req.files || [];
        if (!files.length) errors.images = "Add at least one photo.";
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (!hasContact(user)) return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });

        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const [today, total] = await Promise.all([
            WorkerMaterial.countDocuments({ userId: req.user.userId, createdAt: { $gte: since } }),
            WorkerMaterial.countDocuments({ userId: req.user.userId }),
        ]);
        if (today >= MAX_NEW_PER_DAY) return res.status(429).json({ success: false, message: `You can publish up to ${MAX_NEW_PER_DAY} items a day.` });
        if (total >= MAX_LISTINGS) return res.status(429).json({ success: false, message: `You can have up to ${MAX_LISTINGS} listings. Delete old ones first.` });

        images = await materialImages.uploadImages(files);
        const material = await WorkerMaterial.create({ ...data, images, userId: req.user.userId });
        images = [];
        return res.status(201).json({ success: true, message: "Your material is published.", material: toMaterialView(material.toObject(), { full: true }) });
    } catch (error) {
        if (images.length) await materialImages.deleteImages(images);
        console.error("[Workers] Material create error:", error);
        return res.status(500).json({ success: false, message: "Unable to publish your material." });
    }
}

async function loadOwnMaterial(req, res) {
    if (!isId(req.params.id)) {
        res.status(400).json({ success: false, message: "Invalid listing ID." });
        return null;
    }
    const material = await WorkerMaterial.findById(req.params.id).lean();
    if (!material) {
        res.status(404).json({ success: false, message: "Listing not found." });
        return null;
    }
    if (!same(material.userId, req.user.userId)) {
        res.status(403).json({ success: false, message: "This is not your listing." });
        return null;
    }
    return material;
}

/** Images kept (by path, in the given order) + new ones; the rest are removed. */
export function mergeImages(previous = [], keepPaths = [], uploaded = []) {
    const keep = new Set((Array.isArray(keepPaths) ? keepPaths : []).map(String));
    const kept = previous.filter((image) => keep.has(image.path));
    return { images: [...kept, ...uploaded], removed: previous.filter((image) => !keep.has(image.path)) };
}

export async function updateMaterial(req, res) {
    let uploaded = [];
    try {
        const material = await loadOwnMaterial(req, res);
        if (!material) return;
        const body = readMaterialBody(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildMaterial(body);
        const files = req.files || [];
        const keptCount = (material.images || []).filter((image) => (body.keepImages || []).includes(image.path)).length;
        if (keptCount + files.length === 0) errors.images = "Add at least one photo.";
        if (keptCount + files.length > MAX_PHOTOS) errors.images = `Up to ${MAX_PHOTOS} photos.`;
        if (Object.keys(errors).length) return badRequest(res, errors);

        uploaded = await materialImages.uploadImages(files);
        const { images, removed } = mergeImages(material.images, body.keepImages, uploaded);
        await WorkerMaterial.updateOne({ _id: material._id }, { $set: { ...data, images } });
        uploaded = [];
        if (removed.length) await materialImages.deleteImages(removed);

        const updated = await WorkerMaterial.findById(material._id).lean();
        return res.status(200).json({ success: true, message: "Your listing is updated.", material: toMaterialView(updated, { full: true }) });
    } catch (error) {
        if (uploaded.length) await materialImages.deleteImages(uploaded);
        console.error("[Workers] Material update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update your listing." });
    }
}

export async function setMaterialStatus(req, res) {
    try {
        const material = await loadOwnMaterial(req, res);
        if (!material) return;
        const to = String(req.body?.status || "");
        if (!canMove(MATERIAL_TRANSITIONS, material.status, to)) {
            return res.status(400).json({ success: false, message: `A ${material.status} listing cannot become ${to || "that"}.` });
        }
        await WorkerMaterial.updateOne({ _id: material._id }, { $set: { status: to, statusChangedAt: new Date() } });
        // Sold: buyers still waiting are told (their requests are closed).
        if (to === "sold") inBackground("Material sold notifications", notifyMaterialUnavailable({ material, io: ioOf(req) }));
        return res.status(200).json({ success: true, status: to });
    } catch (error) {
        console.error("[Workers] Material status error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the status." });
    }
}

/** Delete a listing, its requests and its photos (owner, admin, account deletion). */
export async function removeMaterial(material) {
    await WorkerMaterialRequest.deleteMany({ materialId: material._id });
    await WorkerMaterial.deleteOne({ _id: material._id });
    await materialImages.deleteImages(material.images || []);
}

export async function deleteMaterial(req, res) {
    try {
        const material = await loadOwnMaterial(req, res);
        if (!material) return;
        await notifyMaterialUnavailable({ material, io: ioOf(req), deleted: true }).catch((error) => console.error("[Workers] Material delete notifications:", error));
        await removeMaterial(material);
        return res.status(200).json({ success: true, message: "Your listing is deleted." });
    } catch (error) {
        console.error("[Workers] Material delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete this listing." });
    }
}

/* --------------------------------------------------
   Buy / rent requests
-------------------------------------------------- */

export async function sendMaterialRequest(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid listing ID." });
        const material = await WorkerMaterial.findById(req.params.id).lean();
        if (!material || !PUBLIC_STATUSES.includes(material.status) || (await isPublisherSuspended(material.userId))) {
            return res.status(404).json({ success: false, message: "Listing not found." });
        }
        if (same(material.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own listing." });
        if (material.status !== "available") return res.status(409).json({ success: false, message: "This material is reserved for now." });

        const { data, errors } = buildMaterialRequest(req.body || {}, material);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (!hasContact(user)) return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });

        const existing = await WorkerMaterialRequest.findOne({ materialId: material._id, requesterId: req.user.userId }).lean();
        if (existing?.status === "accepted") return res.status(409).json({ success: false, message: "Your request is already accepted." });

        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const today = await WorkerMaterialRequest.countDocuments({ requesterId: req.user.userId, createdAt: { $gte: since } });
        if (!existing && today >= MAX_REQUESTS_PER_DAY) {
            return res.status(429).json({ success: false, message: `You can send up to ${MAX_REQUESTS_PER_DAY} requests a day.` });
        }

        // Pending: the buyer changes his request. Declined / cancelled: sent again.
        const request = await WorkerMaterialRequest.findOneAndUpdate(
            { materialId: material._id, requesterId: req.user.userId },
            {
                $set: { ...data, ownerId: material.userId, status: "pending", answeredAt: null, readAt: null },
                $setOnInsert: { materialId: material._id, requesterId: req.user.userId },
            },
            { upsert: true, returnDocument: "after" }
        ).lean();

        if (existing?.status !== "pending") inBackground("Material request notification", notifyNewMaterialRequest({ material, request, io: ioOf(req) }));
        return res.status(existing ? 200 : 201).json({
            success: true,
            message: existing?.status === "pending" ? "Your request is updated." : "Your request is sent.",
            request: toMaterialRequestView(request, material),
        });
    } catch (error) {
        console.error("[Workers] Material request error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your request." });
    }
}

/** Seller: accept / decline. Buyer: cancel. */
export async function answerMaterialRequest(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.requestId)) return res.status(400).json({ success: false, message: "Invalid ID." });
        const [material, request] = await Promise.all([
            WorkerMaterial.findById(req.params.id).lean(),
            WorkerMaterialRequest.findOne({ _id: req.params.requestId, materialId: req.params.id }).lean(),
        ]);
        if (!material || !request) return res.status(404).json({ success: false, message: "Request not found." });

        const action = String(req.body?.action || "");
        const io = ioOf(req);

        if (action === "cancel") {
            if (!same(request.requesterId, req.user.userId)) return res.status(403).json({ success: false, message: "This is not your request." });
            if (!["pending", "accepted"].includes(request.status)) return res.status(409).json({ success: false, message: "This request is already closed." });
            await WorkerMaterialRequest.updateOne({ _id: request._id }, { $set: { status: "cancelled", answeredAt: new Date() } });
            inBackground("Material cancel notification", notifyMaterialCancelled({ material, request, io }));
            return res.status(200).json({ success: true, status: "cancelled" });
        }

        if (!["accept", "decline"].includes(action)) return res.status(400).json({ success: false, message: "Unknown action." });
        if (!same(material.userId, req.user.userId)) return res.status(403).json({ success: false, message: "This is not your listing." });
        if (request.status !== "pending") return res.status(409).json({ success: false, message: "This request is already answered." });

        const accepted = action === "accept";
        if (accepted) {
            const seller = await User.findById(material.userId).select(OWNER_CONTACT_FIELDS).lean();
            if (!hasContact(seller)) return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });
        }
        await WorkerMaterialRequest.updateOne({ _id: request._id }, { $set: { status: accepted ? "accepted" : "declined", answeredAt: new Date() } });
        // Accepting can also reserve the material (one item, or the whole lot).
        if (accepted && req.body?.reserve && material.status === "available") {
            await WorkerMaterial.updateOne({ _id: material._id }, { $set: { status: "reserved", statusChangedAt: new Date() } });
        }
        inBackground("Material answer notification", notifyMaterialAnswer({ material, request, accepted, io }));

        let requester = null;
        if (accepted) {
            const user = await User.findById(request.requesterId).select(OWNER_CONTACT_FIELDS).lean();
            requester = person(user, { full: true, contact: contactOf(user) });
        }
        return res.status(200).json({ success: true, status: accepted ? "accepted" : "declined", ...(requester ? { requester } : {}) });
    } catch (error) {
        console.error("[Workers] Material answer error:", error);
        return res.status(500).json({ success: false, message: "Unable to answer this request." });
    }
}
