// backend/apps/workers/controllers/materialWantedController.js
//
// Material market, "Wanted" tab: "I am looking for…" ads. Owners of the
// material send an offer; when the poster accepts one, both see each other's
// phone / WhatsApp. Owners of matching listings (same category and city) are
// notified when the ad is posted. An ad stays open 30 days.
//
//   GET    /materials/wanted                 list (q, category, kind, city, page, limit)
//   GET    /materials/wanted/mine            my ads (+ offer counts)
//   GET    /materials/wanted/offers/mine     offers I sent (+ poster contact when accepted)
//   GET    /materials/wanted/:id             ad; poster: + offers; seller: + his offer
//   POST   /materials/wanted                 post (multipart: data + up to 3 images)
//   PATCH  /materials/wanted/:id             edit (data.keepImages)
//   PATCH  /materials/wanted/:id/status      { status: open | found | closed }
//   DELETE /materials/wanted/:id
//   POST   /materials/wanted/:id/offers      { kind, price, priceUnit, condition, delivery, message, materialId }
//   PATCH  /materials/wanted/:id/offers/:oid { action: accept | decline } (poster), { action: cancel } (seller)

import mongoose from "mongoose";

import WorkerMaterialWanted from "../models/WorkerMaterialWanted.js";
import WorkerMaterialOffer from "../models/WorkerMaterialOffer.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isPublisherSuspended, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import {
    CATEGORY_IDS,
    MAX_OFFERS_PER_DAY,
    MAX_WANTED_OPEN,
    MAX_WANTED_PER_DAY,
    WANTED_OPEN_DAYS,
    WANTED_PHOTOS,
    WANTED_TRANSITIONS,
} from "../utils/materialOptions.js";
import { buildOffer, buildWanted } from "../utils/materialValidation.js";
import { canMove } from "../utils/jobValidation.js";
import { escapeRegex, normalize } from "../utils/workerValidation.js";
import { mergeImages, readMaterialBody, toMaterialView } from "./materialController.js";
import { notifyNewOffer, notifyOfferAnswer, notifyOfferCancelled, notifyWantedClosed, notifyWantedMatches } from "../services/materialNotifier.js";
import { recordView } from "./statsTrackingController.js";

export const wantedImages = createImageUpload({ folder: "multi-services/worker-wanted", field: "images", maxFiles: WANTED_PHOTOS });

const isId = (value) => /^[a-f\d]{24}$/i.test(String(value || "")) && mongoose.Types.ObjectId.isValid(String(value));
const same = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors, message = "Please check the highlighted fields.") => res.status(400).json({ success: false, message, errors });
const ioOf = (req) => req.app?.get?.("io");
const inBackground = (label, promise) => promise.catch((error) => console.error(`[Workers] ${label}:`, error));
const CONTACT_REQUIRED = "Verify your phone or WhatsApp number in Settings first: it is shared when an offer is accepted.";

const contactOf = (user) => {
    const contact = contactFromOwner(user);
    return { phone: contact.contactVerified.phone ? contact.phone : "", whatsappNumber: contact.contactVerified.whatsapp ? contact.whatsappNumber : "" };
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

/** Open and not past its 30 days. */
export const isOpen = (wanted, now = new Date()) => wanted?.status === "open" && new Date(wanted.expiresAt) > now;

export function toWantedView(wanted, { poster = null, counts = null, myOffer = null, offers = null, now = new Date() } = {}) {
    if (!wanted) return null;
    return {
        id: String(wanted._id),
        userId: String(wanted.userId),
        title: wanted.title,
        description: wanted.description || "",
        category: wanted.category,
        customCategory: wanted.customCategory || "",
        kind: wanted.kind,
        conditions: wanted.conditions || [],
        quantity: wanted.quantity || 1,
        budget: wanted.budget ?? null,
        neededFrom: wanted.neededFrom,
        duration: wanted.duration ?? null,
        durationUnit: wanted.durationUnit || "day",
        delivery: Boolean(wanted.delivery),
        city: wanted.city,
        neighborhood: wanted.neighborhood || "",
        images: (wanted.images || []).map((image) => ({ path: image.path })),
        status: wanted.status,
        // "expired": open but past its 30 days (reopen to extend).
        expired: wanted.status === "open" && new Date(wanted.expiresAt) <= now,
        expiresAt: wanted.expiresAt,
        notifiedCount: wanted.notifiedCount || 0,
        views: wanted.views || 0,
        createdAt: wanted.createdAt,
        updatedAt: wanted.updatedAt,
        poster,
        ...(counts ? { counts } : {}),
        ...(myOffer ? { myOffer } : {}),
        ...(offers ? { offers } : {}),
    };
}

export function toOfferView(offer, { seller = null, material = null } = {}) {
    if (!offer) return null;
    return {
        id: String(offer._id),
        wantedId: String(offer.wantedId),
        kind: offer.kind,
        price: offer.price,
        priceUnit: offer.priceUnit,
        condition: offer.condition,
        delivery: Boolean(offer.delivery),
        message: offer.message || "",
        materialId: offer.materialId ? String(offer.materialId) : null,
        status: offer.status,
        createdAt: offer.createdAt,
        answeredAt: offer.answeredAt,
        ...(seller ? { seller } : {}),
        ...(material ? { material } : {}),
    };
}

/** List filter (pure, tested). */
export function wantedFilter(query = {}, now = new Date()) {
    const filter = { status: "open", expiresAt: { $gt: now } };
    const and = [];
    normalize(query.q || "")
        .trim()
        .slice(0, 80)
        .split(/\s+/)
        .filter((word) => word.length > 1)
        .slice(0, 6)
        .forEach((word) => and.push({ searchText: { $regex: escapeRegex(word) } }));
    if (CATEGORY_IDS.has(String(query.category || ""))) filter.category = String(query.category);
    // "buy": ads to buy (or either); "rent": ads to rent (or either).
    if (["buy", "rent"].includes(query.kind)) filter.kind = { $in: [query.kind, "either"] };
    const city = String(query.city || "").trim().slice(0, 60);
    if (city) filter.city = { $regex: `^${escapeRegex(city)}$`, $options: "i" };
    if (and.length) filter.$and = and;
    return filter;
}

/* --------------------------------------------------
   Lists
-------------------------------------------------- */

export async function listWanted(req, res) {
    try {
        const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 24));
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const filter = await hideSuspended(wantedFilter(req.query));
        const [items, total] = await Promise.all([
            WorkerMaterialWanted.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            WorkerMaterialWanted.countDocuments(filter),
        ]);
        const ids = items.map((item) => item._id);
        const [posters, offerRows] = await Promise.all([
            User.find({ _id: { $in: [...new Set(items.map((item) => String(item.userId)))] } }).select("firstName lastName profileImage").lean(),
            ids.length ? WorkerMaterialOffer.aggregate([{ $match: { wantedId: { $in: ids } } }, { $group: { _id: "$wantedId", count: { $sum: 1 } } }]) : [],
        ]);
        const posterOf = new Map(posters.map((user) => [String(user._id), user]));
        const offersOf = new Map(offerRows.map((row) => [String(row._id), row.count]));
        return res.status(200).json({
            success: true,
            items: items.map((item) => toWantedView(item, { poster: person(posterOf.get(String(item.userId))), counts: { offers: offersOf.get(String(item._id)) || 0 } })),
            total,
            page,
            pages: Math.max(1, Math.ceil(total / limit)),
        });
    } catch (error) {
        console.error("[Workers] Wanted list error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the wanted ads." });
    }
}

export async function listMyWanted(req, res) {
    try {
        const items = await WorkerMaterialWanted.find({ userId: req.user.userId }).sort({ createdAt: -1 }).lean();
        const rows = items.length
            ? await WorkerMaterialOffer.aggregate([
                  { $match: { wantedId: { $in: items.map((item) => item._id) } } },
                  { $group: { _id: { wantedId: "$wantedId", status: "$status" }, count: { $sum: 1 } } },
              ])
            : [];
        const countsOf = new Map();
        rows.forEach((row) => {
            const key = String(row._id.wantedId);
            const counts = countsOf.get(key) || { offers: 0, pending: 0, accepted: 0 };
            counts.offers += row.count;
            if (row._id.status === "pending") counts.pending = row.count;
            if (row._id.status === "accepted") counts.accepted = row.count;
            countsOf.set(key, counts);
        });
        return res.status(200).json({ success: true, items: items.map((item) => toWantedView(item, { counts: countsOf.get(String(item._id)) || { offers: 0, pending: 0, accepted: 0 } })) });
    } catch (error) {
        console.error("[Workers] My wanted error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your wanted ads." });
    }
}

export async function listMyOffers(req, res) {
    try {
        const offers = await WorkerMaterialOffer.find({ sellerId: req.user.userId }).sort({ updatedAt: -1 }).limit(200).lean();
        const ads = await WorkerMaterialWanted.find({ _id: { $in: offers.map((offer) => offer.wantedId) } }).lean();
        const adOf = new Map(ads.map((ad) => [String(ad._id), ad]));
        const posters = await User.find({ _id: { $in: [...new Set(ads.map((ad) => String(ad.userId)))] } })
            .select(OWNER_CONTACT_FIELDS)
            .lean();
        const posterOf = new Map(posters.map((user) => [String(user._id), user]));
        const items = offers
            .filter((offer) => adOf.has(String(offer.wantedId)))
            .map((offer) => {
                const ad = adOf.get(String(offer.wantedId));
                const accepted = offer.status === "accepted";
                const poster = posterOf.get(String(ad.userId));
                return { ...toOfferView(offer), wanted: toWantedView(ad, { poster: person(poster, { full: accepted, contact: accepted ? contactOf(poster) : null }) }) };
            });
        return res.status(200).json({ success: true, items });
    } catch (error) {
        console.error("[Workers] My offers error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your offers." });
    }
}

/* --------------------------------------------------
   One ad
-------------------------------------------------- */

export async function getWanted(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ad ID." });
        const wanted = await WorkerMaterialWanted.findById(req.params.id).lean();
        if (!wanted) return res.status(404).json({ success: false, message: "Ad not found." });

        const viewerId = req.user?.userId || null;
        const owner = same(viewerId, wanted.userId);
        const admin = !owner && viewerId ? await isRequesterAdmin(req) : false;
        if (!owner && !admin && (await isPublisherSuspended(wanted.userId))) return res.status(404).json({ success: false, message: "Ad not found." });

        const posterUser = await User.findById(wanted.userId).select(OWNER_CONTACT_FIELDS).lean();

        if (owner || admin) {
            const offers = await WorkerMaterialOffer.find({ wantedId: wanted._id }).sort({ createdAt: -1 }).lean();
            const [sellers, listings] = await Promise.all([
                User.find({ _id: { $in: offers.map((offer) => offer.sellerId) } }).select(OWNER_CONTACT_FIELDS).lean(),
                WorkerMaterial.find({ _id: { $in: offers.map((offer) => offer.materialId).filter(Boolean) } }).lean(),
            ]);
            const sellerOf = new Map(sellers.map((user) => [String(user._id), user]));
            const listingOf = new Map(listings.map((listing) => [String(listing._id), listing]));
            if (owner) {
                const unread = offers.filter((offer) => offer.status === "pending" && !offer.readAt).map((offer) => offer._id);
                if (unread.length) await WorkerMaterialOffer.updateMany({ _id: { $in: unread } }, { $set: { readAt: new Date() } });
            }
            const rank = { pending: 0, accepted: 1, declined: 2, cancelled: 3 };
            offers.sort((a, b) => rank[a.status] - rank[b.status] || new Date(b.createdAt) - new Date(a.createdAt));
            return res.status(200).json({
                success: true,
                role: owner ? "owner" : "admin",
                wanted: toWantedView(wanted, {
                    poster: person(posterUser, { full: true }),
                    offers: offers.map((offer) => {
                        const seller = sellerOf.get(String(offer.sellerId));
                        const accepted = offer.status === "accepted";
                        const listing = offer.materialId ? listingOf.get(String(offer.materialId)) : null;
                        return toOfferView(offer, {
                            seller: person(seller, { full: accepted, contact: accepted ? contactOf(seller) : null }),
                            material: listing ? toMaterialView(listing) : null,
                        });
                    }),
                }),
            });
        }

        const mine = viewerId ? await WorkerMaterialOffer.findOne({ wantedId: wanted._id, sellerId: viewerId }).lean() : null;
        const accepted = mine?.status === "accepted";
        if (!mine) await WorkerMaterialWanted.updateOne({ _id: wanted._id }, { $inc: { views: 1 } });
        // Daily worker › Statistics (owners and bots are not counted).
        recordView(req, "wanted", wanted);
        // My listings that could answer it (to attach one to the offer).
        const myListings = viewerId
            ? await WorkerMaterial.find({ userId: viewerId, status: { $in: ["available", "reserved"] } }).sort({ createdAt: -1 }).limit(30).lean()
            : [];

        return res.status(200).json({
            success: true,
            role: viewerId ? "seller" : "visitor",
            wanted: toWantedView(wanted, {
                poster: person(posterUser, { full: accepted, contact: accepted ? contactOf(posterUser) : null }),
                myOffer: mine ? toOfferView(mine) : null,
            }),
            myListings: myListings.map((listing) => ({ id: String(listing._id), title: listing.title, image: listing.images?.[0]?.path || "", condition: listing.condition, category: listing.category })),
        });
    } catch (error) {
        console.error("[Workers] Wanted details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this ad." });
    }
}

/* --------------------------------------------------
   Post / edit / status / delete
-------------------------------------------------- */

export async function createWanted(req, res) {
    let images = [];
    try {
        const body = readMaterialBody(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildWanted(body);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (!hasContact(user)) return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });

        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const [today, open] = await Promise.all([
            WorkerMaterialWanted.countDocuments({ userId: req.user.userId, createdAt: { $gte: since } }),
            WorkerMaterialWanted.countDocuments({ userId: req.user.userId, status: "open", expiresAt: { $gt: new Date() } }),
        ]);
        if (today >= MAX_WANTED_PER_DAY) return res.status(429).json({ success: false, message: `You can post up to ${MAX_WANTED_PER_DAY} wanted ads a day.` });
        if (open >= MAX_WANTED_OPEN) return res.status(429).json({ success: false, message: `You already have ${MAX_WANTED_OPEN} open wanted ads. Close one first.` });

        images = await wantedImages.uploadImages(req.files || []);
        const wanted = await WorkerMaterialWanted.create({ ...data, images, userId: req.user.userId });
        images = [];

        inBackground(
            "Wanted notifications",
            notifyWantedMatches({ wanted: wanted.toObject(), io: ioOf(req) }).then((count) => WorkerMaterialWanted.updateOne({ _id: wanted._id }, { $set: { notifiedCount: count } }))
        );
        return res.status(201).json({ success: true, message: "Your ad is posted.", wanted: toWantedView(wanted.toObject()) });
    } catch (error) {
        if (images.length) await wantedImages.deleteImages(images);
        console.error("[Workers] Wanted create error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your ad." });
    }
}

async function loadOwnWanted(req, res) {
    if (!isId(req.params.id)) {
        res.status(400).json({ success: false, message: "Invalid ad ID." });
        return null;
    }
    const wanted = await WorkerMaterialWanted.findById(req.params.id).lean();
    if (!wanted) {
        res.status(404).json({ success: false, message: "Ad not found." });
        return null;
    }
    if (!same(wanted.userId, req.user.userId)) {
        res.status(403).json({ success: false, message: "This is not your ad." });
        return null;
    }
    return wanted;
}

export async function updateWanted(req, res) {
    let uploaded = [];
    try {
        const wanted = await loadOwnWanted(req, res);
        if (!wanted) return;
        const body = readMaterialBody(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildWanted(body);
        const files = req.files || [];
        const kept = (wanted.images || []).filter((image) => (body.keepImages || []).includes(image.path)).length;
        if (kept + files.length > WANTED_PHOTOS) errors.images = `Up to ${WANTED_PHOTOS} photos.`;
        if (Object.keys(errors).length) return badRequest(res, errors);

        // Editing does not extend the ad (reopen does).
        delete data.expiresAt;
        uploaded = await wantedImages.uploadImages(files);
        const { images, removed } = mergeImages(wanted.images, body.keepImages, uploaded);
        await WorkerMaterialWanted.updateOne({ _id: wanted._id }, { $set: { ...data, images } });
        uploaded = [];
        if (removed.length) await wantedImages.deleteImages(removed);
        const updated = await WorkerMaterialWanted.findById(wanted._id).lean();
        return res.status(200).json({ success: true, message: "Your ad is updated.", wanted: toWantedView(updated) });
    } catch (error) {
        if (uploaded.length) await wantedImages.deleteImages(uploaded);
        console.error("[Workers] Wanted update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update your ad." });
    }
}

export async function setWantedStatus(req, res) {
    try {
        const wanted = await loadOwnWanted(req, res);
        if (!wanted) return;
        const to = String(req.body?.status || "");
        const now = new Date();
        // An expired open ad can be reopened (extended) too.
        const from = wanted.status === "open" && !isOpen(wanted, now) && to === "open" ? "closed" : wanted.status;
        if (!canMove(WANTED_TRANSITIONS, from, to)) return res.status(400).json({ success: false, message: `A ${wanted.status} ad cannot become ${to || "that"}.` });

        const update = { status: to, statusChangedAt: now };
        if (to === "open") {
            const until = new Date(now);
            until.setUTCDate(until.getUTCDate() + WANTED_OPEN_DAYS);
            update.expiresAt = until;
        }
        await WorkerMaterialWanted.updateOne({ _id: wanted._id }, { $set: update });
        if (to !== "open") inBackground("Wanted closed notifications", notifyWantedClosed({ wanted, io: ioOf(req) }));
        return res.status(200).json({ success: true, status: to, expiresAt: update.expiresAt || wanted.expiresAt });
    } catch (error) {
        console.error("[Workers] Wanted status error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the status." });
    }
}

/** Delete an ad, its offers and its photos (poster, admin, account deletion). */
export async function removeWanted(wanted) {
    await WorkerMaterialOffer.deleteMany({ wantedId: wanted._id });
    await WorkerMaterialWanted.deleteOne({ _id: wanted._id });
    await wantedImages.deleteImages(wanted.images || []);
}

export async function deleteWanted(req, res) {
    try {
        const wanted = await loadOwnWanted(req, res);
        if (!wanted) return;
        await notifyWantedClosed({ wanted, io: ioOf(req), deleted: true }).catch((error) => console.error("[Workers] Wanted delete notifications:", error));
        await removeWanted(wanted);
        return res.status(200).json({ success: true, message: "Your ad is deleted." });
    } catch (error) {
        console.error("[Workers] Wanted delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete this ad." });
    }
}

/* --------------------------------------------------
   Offers
-------------------------------------------------- */

export async function sendOffer(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid ad ID." });
        const wanted = await WorkerMaterialWanted.findById(req.params.id).lean();
        if (!wanted || (await isPublisherSuspended(wanted.userId))) return res.status(404).json({ success: false, message: "Ad not found." });
        if (same(wanted.userId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own ad." });
        if (!isOpen(wanted)) return res.status(409).json({ success: false, message: "This ad is closed." });

        const { data, errors } = buildOffer(req.body || {}, wanted);
        if (data.materialId) {
            const listing = await WorkerMaterial.findOne({ _id: data.materialId, userId: req.user.userId }).select("_id").lean();
            if (!listing) errors.materialId = "Choose one of your listings.";
        }
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (!hasContact(user)) return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });

        const existing = await WorkerMaterialOffer.findOne({ wantedId: wanted._id, sellerId: req.user.userId }).lean();
        if (existing?.status === "accepted") return res.status(409).json({ success: false, message: "Your offer is already accepted." });
        if (!existing) {
            const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
            const today = await WorkerMaterialOffer.countDocuments({ sellerId: req.user.userId, createdAt: { $gte: since } });
            if (today >= MAX_OFFERS_PER_DAY) return res.status(429).json({ success: false, message: `You can send up to ${MAX_OFFERS_PER_DAY} offers a day.` });
        }

        const offer = await WorkerMaterialOffer.findOneAndUpdate(
            { wantedId: wanted._id, sellerId: req.user.userId },
            { $set: { ...data, ownerId: wanted.userId, status: "pending", answeredAt: null, readAt: null }, $setOnInsert: { wantedId: wanted._id, sellerId: req.user.userId } },
            { upsert: true, returnDocument: "after" }
        ).lean();

        if (existing?.status !== "pending") inBackground("Offer notification", notifyNewOffer({ wanted, offer, io: ioOf(req) }));
        return res.status(existing ? 200 : 201).json({
            success: true,
            message: existing?.status === "pending" ? "Your offer is updated." : "Your offer is sent.",
            offer: toOfferView(offer),
        });
    } catch (error) {
        console.error("[Workers] Offer error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your offer." });
    }
}

/** Poster: accept / decline. Seller: cancel. */
export async function answerOffer(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.offerId)) return res.status(400).json({ success: false, message: "Invalid ID." });
        const [wanted, offer] = await Promise.all([
            WorkerMaterialWanted.findById(req.params.id).lean(),
            WorkerMaterialOffer.findOne({ _id: req.params.offerId, wantedId: req.params.id }).lean(),
        ]);
        if (!wanted || !offer) return res.status(404).json({ success: false, message: "Offer not found." });
        const action = String(req.body?.action || "");
        const io = ioOf(req);

        if (action === "cancel") {
            if (!same(offer.sellerId, req.user.userId)) return res.status(403).json({ success: false, message: "This is not your offer." });
            if (!["pending", "accepted"].includes(offer.status)) return res.status(409).json({ success: false, message: "This offer is already closed." });
            await WorkerMaterialOffer.updateOne({ _id: offer._id }, { $set: { status: "cancelled", answeredAt: new Date() } });
            inBackground("Offer cancel notification", notifyOfferCancelled({ wanted, offer, io }));
            return res.status(200).json({ success: true, status: "cancelled" });
        }

        if (!["accept", "decline"].includes(action)) return res.status(400).json({ success: false, message: "Unknown action." });
        if (!same(wanted.userId, req.user.userId)) return res.status(403).json({ success: false, message: "This is not your ad." });
        if (offer.status !== "pending") return res.status(409).json({ success: false, message: "This offer is already answered." });

        const accepted = action === "accept";
        if (accepted) {
            const poster = await User.findById(wanted.userId).select(OWNER_CONTACT_FIELDS).lean();
            if (!hasContact(poster)) return res.status(403).json({ success: false, code: "CONTACT_NOT_VERIFIED", message: CONTACT_REQUIRED });
        }
        await WorkerMaterialOffer.updateOne({ _id: offer._id }, { $set: { status: accepted ? "accepted" : "declined", answeredAt: new Date() } });
        // Accepting can also mark the ad as found (other sellers still waiting are told).
        if (accepted && req.body?.found && isOpen(wanted)) {
            await WorkerMaterialWanted.updateOne({ _id: wanted._id }, { $set: { status: "found", statusChangedAt: new Date() } });
            inBackground("Wanted found notifications", notifyWantedClosed({ wanted, io }));
        }
        inBackground("Offer answer notification", notifyOfferAnswer({ wanted, offer, accepted, io }));

        let seller = null;
        if (accepted) {
            const user = await User.findById(offer.sellerId).select(OWNER_CONTACT_FIELDS).lean();
            seller = person(user, { full: true, contact: contactOf(user) });
        }
        return res.status(200).json({ success: true, status: accepted ? "accepted" : "declined", ...(seller ? { seller } : {}) });
    } catch (error) {
        console.error("[Workers] Offer answer error:", error);
        return res.status(500).json({ success: false, message: "Unable to answer this offer." });
    }
}

