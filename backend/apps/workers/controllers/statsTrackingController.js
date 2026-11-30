// backend/apps/workers/controllers/statsTrackingController.js
//
// Counts what visitors do in Daily worker (for Daily worker › Statistics).
//   - views: recorded by the server when a worker profile, a material listing
//     or a wanted ad is opened (see recordView);
//   - searches: recorded when the worker list is searched with a trade or a
//     city (see recordSearch): what clients look for, and if they found it;
//   - external profiles: recorded by POST /external-profiles/:id/click;
//   - contacts: POST /api/workers/stats/contact  { itemType: "worker" | "material" | "wanted", itemId, channel: "phone" | "whatsapp" }
// The same visitor repeating the same action within 30 seconds (10 minutes
// for a search) counts once. Recording never slows down or breaks a page.

import mongoose from "mongoose";

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import WorkerMaterialWanted from "../models/WorkerMaterialWanted.js";
import WorkerStatEvent, { CONTACT_CHANNELS } from "../models/WorkerStatEvent.js";
import { getReferrer, getVisitorKey, isBotRequest } from "../../main/utils/analytics.js";

const DUPLICATE_WINDOW_MS = 30 * 1000;
const SEARCH_WINDOW_MS = 10 * 60 * 1000;
const ITEM_TYPES = ["worker", "material", "wanted"];

/** What an event keeps of a profile / material / wanted ad (for the charts). */
export function detailsOf(itemType, item) {
    if (!item) return null;
    if (itemType === "worker") {
        const first = item.offers?.[0] || {};
        return {
            itemType,
            ownerId: item.userId || null,
            title: [item.firstName, item.lastName].filter(Boolean).join(" "),
            trade: first.trade || item.trades?.[0] || "",
            city: item.baseCity || "",
        };
    }
    return {
        itemType,
        ownerId: item.userId || null,
        title: item.title || "",
        category: item.category || "",
        city: item.city || "",
    };
}

const MODELS = { worker: WorkerProfile, material: WorkerMaterial, wanted: WorkerMaterialWanted };
const FIELDS = {
    worker: "userId firstName lastName offers.trade trades baseCity",
    material: "userId title category city",
    wanted: "userId title category city",
};

export async function describeItem(itemType, itemId, models = MODELS) {
    if (!ITEM_TYPES.includes(itemType) || !mongoose.isValidObjectId(itemId)) return null;
    const item = await models[itemType].findById(itemId).select(FIELDS[itemType]).lean();
    return detailsOf(itemType, item);
}

/** Records one event unless it is a bot, the owner, or a repeat. Returns { counted, reason }. */
export async function recordEvent(req, { kind, itemId = null, details, channel = "" }, { EventModel = WorkerStatEvent, now = new Date() } = {}) {
    if (isBotRequest(req)) return { counted: false, reason: "bot" };

    const userId = req.user?.userId || null;
    if (userId && details.ownerId && String(details.ownerId) === String(userId)) return { counted: false, reason: "owner" };

    const visitorKey = getVisitorKey(req);
    const windowMs = kind === "search" ? SEARCH_WINDOW_MS : DUPLICATE_WINDOW_MS;
    const sameAction = kind === "search" ? { trade: details.trade || "", city: details.city || "" } : { itemId, channel };
    const repeated = await EventModel.exists({
        kind,
        visitorKey,
        ...sameAction,
        createdAt: { $gte: new Date(now.getTime() - windowMs) },
    });
    if (repeated) return { counted: false, reason: "repeat" };

    await EventModel.create({ ...details, kind, itemId, channel, userId, visitorKey, referrer: getReferrer(req) });
    return { counted: true };
}

/** Fire and forget: a page never waits for its statistics. */
const quietly = (promise) => {
    promise.catch((error) => console.error("[WorkerStats]", error.message));
};

/** A worker profile / material / wanted ad was opened (item already loaded). */
export function recordView(req, itemType, item) {
    const details = detailsOf(itemType, item);
    if (details) quietly(recordEvent(req, { kind: "view", itemId: item._id, details }));
}

/**
 * A search of workers with a trade and/or a city (first page only).
 * "results" = workers found: 0 means the client did not find anyone.
 */
export function recordSearch(req, { trade = "", city = "", results = 0 }) {
    if (!trade && !city) return;
    if (Number(req.query?.page || 1) > 1) return;
    quietly(recordEvent(req, { kind: "search", details: { itemType: "search", trade, city, results } }));
}

/** An external profile (Mo9ef, 7rafti...) was opened. */
export function recordExternal(req, profile) {
    if (!profile) return;
    quietly(
        recordEvent(req, {
            kind: "external",
            itemId: profile._id,
            details: {
                itemType: "external",
                title: profile.title || "",
                trade: profile.trade || "",
                city: profile.city || "",
                sourceDomain: String(profile.sourceDomain || "").replace(/^www\./, ""),
            },
        })
    );
}

export async function trackContact(req, res) {
    try {
        const itemType = String(req.body?.itemType || "");
        const itemId = String(req.body?.itemId || "");
        const channel = String(req.body?.channel || "");
        if (!ITEM_TYPES.includes(itemType) || !mongoose.isValidObjectId(itemId) || !CONTACT_CHANNELS.includes(channel)) {
            return res.status(400).json({ success: false, message: "Invalid contact." });
        }

        const details = await describeItem(itemType, itemId);
        if (!details) return res.status(404).json({ success: false, message: "Not found." });

        const result = await recordEvent(req, { kind: "contact", itemId, details, channel });
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        console.error("[WorkerStats] contact", error.message);
        return res.status(500).json({ success: false, message: "Unable to record the contact." });
    }
}
