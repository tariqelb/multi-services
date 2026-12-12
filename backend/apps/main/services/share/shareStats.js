// backend/apps/main/services/share/shareStats.js
//
// Sharing statistics: record a share or an opened share link, the owner's
// summary (My account) and the admin statistics (Visits page).

import crypto from "node:crypto";
import mongoose from "mongoose";

import ShareEvent, { SHARE_CHANNELS } from "../../models/ShareEvent.js";
import { getShareBuilder } from "../serviceRegistry.js";
import { countPair, countUnique, mergeTrends, trendRows } from "../../utils/statsKit.js";
import { currentMatch } from "../../utils/analytics.js";

const DEDUPE_MS = 10 * 60 * 1000;

// Robots that read a link to draw its preview (they are not visits).
const PREVIEW_BOTS = /bot|crawl|spider|preview|facebookexternalhit|facebookcatalog|whatsapp|telegram|twitter|slack|discord|linkedin|skype|viber|embedly|quora|pinterest|vkshare|w3c_validator|headless|curl|wget|python|axios|node-fetch/i;

export const isPreviewBot = (userAgent) => !userAgent || PREVIEW_BOTS.test(String(userAgent));

export const visitorKeyOf = ({ ip = "", userAgent = "", userId = "" }) =>
    crypto.createHash("sha256").update(`${userId || ip}|${userAgent}`).digest("hex").slice(0, 24);

const toId = (value) => (value && mongoose.isValidObjectId(value) ? new mongoose.Types.ObjectId(String(value)) : null);

/** Saves one event; the same visitor, item and kind count once every 10 minutes. Never throws. */
export async function recordShareEvent({ kind, type, itemId, ownerId, channel = "", userId = null, ip = "", userAgent = "" }) {
    try {
        const id = toId(itemId);
        if (!id) return false;
        const visitorKey = visitorKeyOf({ ip, userAgent, userId });
        const recent = await ShareEvent.exists({ kind, itemId: id, visitorKey, channel, createdAt: { $gte: new Date(Date.now() - DEDUPE_MS) } });
        if (recent) return false;
        await ShareEvent.create({ kind, type, itemId: id, ownerId: toId(ownerId), channel: kind === "share" && SHARE_CHANNELS.includes(channel) ? channel : "", userId: toId(userId), visitorKey });
        return true;
    } catch (error) {
        console.error("Share event not saved:", error.message);
        return false;
    }
}

/** Title and page of items (newest card; null when hidden or gone). */
async function describeItems(rows, lang) {
    return Promise.all(
        rows.map(async (row) => {
            let card = null;
            try {
                card = await getShareBuilder(row.type)?.(String(row.itemId), lang);
            } catch {
                card = null;
            }
            return { ...row, itemId: String(row.itemId), title: card?.title || "", path: card?.path || "", available: Boolean(card) };
        }),
    );
}

const perItemStages = (match, limit) => [
    { $match: match },
    {
        $group: {
            _id: { type: "$type", itemId: "$itemId" },
            shares: { $sum: { $cond: [{ $eq: ["$kind", "share"] }, 1, 0] } },
            opens: { $sum: { $cond: [{ $eq: ["$kind", "open"] }, 1, 0] } },
            last: { $max: "$createdAt" },
        },
    },
    { $addFields: { total: { $add: ["$shares", "$opens"] } } },
    { $sort: { total: -1, last: -1 } },
    { $limit: limit },
    { $project: { _id: 0, type: "$_id.type", itemId: "$_id.itemId", shares: 1, opens: 1, last: 1 } },
];

/** My account: shares of my pages and visits through shared links. */
export async function ownerShareSummary(ownerId, lang = "fr") {
    const owner = toId(ownerId);
    if (!owner) return { totals: { shares: 0, opens: 0 }, items: [] };
    const [totals, items] = await Promise.all([
        ShareEvent.aggregate([{ $match: { ownerId: owner } }, { $group: { _id: "$kind", count: { $sum: 1 } } }]),
        ShareEvent.aggregate(perItemStages({ ownerId: owner }, 20)),
    ]);
    const count = (kind) => totals.find((row) => row._id === kind)?.count || 0;
    return { totals: { shares: count("share"), opens: count("open") }, items: await describeItems(items, lang) };
}

/** Admin statistics for a period (window from getRangeWindow). */
export async function adminShareStats(window, lang = "fr") {
    const shareMatch = currentMatch(window, "createdAt", { kind: "share" });
    const openMatch = currentMatch(window, "createdAt", { kind: "open" });
    const [shares, opens, sharers, shareTrend, openTrend, channels, types, top] = await Promise.all([
        countPair(ShareEvent, window, "createdAt", { kind: "share" }),
        countPair(ShareEvent, window, "createdAt", { kind: "open" }),
        countUnique(ShareEvent, shareMatch, "$visitorKey"),
        trendRows(ShareEvent, shareMatch, "createdAt", window.unit, "shares"),
        trendRows(ShareEvent, openMatch, "createdAt", window.unit, "opens"),
        ShareEvent.aggregate([{ $match: shareMatch }, { $group: { _id: "$channel", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        ShareEvent.aggregate([
            { $match: currentMatch(window, "createdAt") },
            { $group: { _id: "$type", shares: { $sum: { $cond: [{ $eq: ["$kind", "share"] }, 1, 0] } }, opens: { $sum: { $cond: [{ $eq: ["$kind", "open"] }, 1, 0] } } } },
            { $sort: { shares: -1, opens: -1 } },
        ]),
        ShareEvent.aggregate(perItemStages(currentMatch(window, "createdAt"), 10)),
    ]);
    return {
        range: window.range,
        kpis: {
            shares,
            opens,
            sharers,
            opensPerShare: shares.value ? Math.round((opens.value / shares.value) * 10) / 10 : 0,
        },
        trend: mergeTrends([shareTrend, openTrend], window, { shares: 0, opens: 0 }),
        channels: channels.map((row) => ({ name: row._id || "other", value: row.value })),
        types: types.map((row) => ({ name: row._id, shares: row.shares, opens: row.opens })),
        top: await describeItems(top, lang),
    };
}
