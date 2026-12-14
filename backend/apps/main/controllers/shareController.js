// backend/apps/main/controllers/shareController.js
//
// GET /api/s/:type/:id?lang=fr — the page behind a share link.
// ?format=json -> { path } of the real page (used by the Android app). The frontend
// shares https://<site>/s/:type/:id; the site sends /s/... here (vercel.json
// rewrite, vite proxy in development). Messaging apps read the preview card;
// people are sent to the real page (after signing in if needed).

import { getShareBuilder } from "../services/serviceRegistry.js";
import { absoluteUrl, buildSharePage } from "../services/share/sharePage.js";
import { isId, pickLang, word } from "../services/share/shareText.js";
import { adminShareStats, isPreviewBot, ownerShareSummary, recordShareEvent } from "../services/share/shareStats.js";
import { SHARE_CHANNELS } from "../models/ShareEvent.js";
import { getRangeWindow } from "../utils/analytics.js";

const firstUrl = (value) => String(value || "").split(",").map((item) => item.trim()).find(Boolean) || "";

/** Address of the website (where people are sent). */
export function siteUrl(req) {
    const configured = firstUrl(process.env.FRONTEND_URL) || firstUrl(process.env.FRONTEND_URLS);
    if (configured) return configured.replace(/\/$/, "");
    const host = req.get("x-forwarded-host") || req.get("host");
    return `${req.get("x-forwarded-proto") || req.protocol}://${host}`;
}

/** Address of this API (photos saved as /uploads/...). */
const apiOrigin = (req) => (process.env.PUBLIC_API_URL || `${req.protocol}://${req.get("host")}`).replace(/\/api\/?$/, "").replace(/\/$/, "");

const DEFAULT_TEXT = {
    en: { title: "MultiServices", description: "Property, vehicles, daily workers, taxis, transporters, delivery men, companies and restaurants in Morocco." },
    fr: { title: "MultiServices", description: "Immobilier, véhicules, travailleurs, taxis, transporteurs, livreurs, entreprises et restaurants au Maroc." },
    ar: { title: "MultiServices", description: "العقار، المركبات، العمال، الطاكسيات، الناقلون، موصلو الطلبات، الشركات والمطاعم في المغرب." },
};

export async function getSharePage(req, res) {
    const lang = pickLang(req.query.lang);
    const site = siteUrl(req);
    const builder = getShareBuilder(String(req.params.type || ""));
    let card = null;

    if (builder && isId(req.params.id)) {
        try {
            card = await builder(String(req.params.id), lang);
        } catch (error) {
            console.error("Share card failed:", error.message);
        }
    }

    // A person (not a preview robot) opened the link: one visit from a share.
    if (card && !isPreviewBot(req.get("user-agent"))) {
        recordShareEvent({ kind: "open", type: req.params.type, itemId: req.params.id, ownerId: card.ownerId, ip: req.ip, userAgent: req.get("user-agent") });
    }

    // The Android app opened a share link: it only needs the page to show.
    if (req.query.format === "json") {
        res.set("Cache-Control", "no-store");
        return res.status(200).json({ success: true, path: card?.path || "/", title: card?.title || "" });
    }

    // Unknown, hidden or removed item: the general card, then the home page.
    const fallback = DEFAULT_TEXT[lang];
    const page = buildSharePage({
        lang,
        title: card?.title || fallback.title,
        description: card?.description || fallback.description,
        image: card?.image ? absoluteUrl(card.image, apiOrigin(req)) : `${site}/og-image.jpg`,
        url: `${site}${card?.path || "/"}`,
        shareUrl: `${site}/s/${encodeURIComponent(req.params.type)}/${encodeURIComponent(req.params.id)}`,
        buttonLabel: word(lang, "seeOn"),
    });

    res.set("Cache-Control", "public, max-age=600");
    res.set("X-Robots-Tag", "noindex");
    return res.status(200).type("html").send(page);
}

// POST /api/s/:type/:id/share { channel } — the Share button was used.
export async function recordShare(req, res) {
    const builder = getShareBuilder(String(req.params.type || ""));
    const channel = SHARE_CHANNELS.includes(req.body?.channel) ? req.body.channel : "native";
    if (!builder || !isId(req.params.id)) return res.status(404).json({ success: false, message: "Not found" });
    const card = await builder(String(req.params.id), "en").catch(() => null);
    if (!card) return res.status(404).json({ success: false, message: "Not found" });
    await recordShareEvent({ kind: "share", type: req.params.type, itemId: req.params.id, ownerId: card.ownerId, channel, userId: req.user?.userId, ip: req.ip, userAgent: req.get("user-agent") });
    return res.json({ success: true });
}

// GET /api/s/mine — My account: how my pages are shared.
export async function getMyShares(req, res) {
    try {
        return res.json({ success: true, ...(await ownerShareSummary(req.user.userId, pickLang(req.query.lang))) });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
}

// GET /api/dashboard/shares?range=30d — admin statistics (Visits page).
export async function getShareStatistics(req, res) {
    try {
        return res.json({ success: true, ...(await adminShareStats(getRangeWindow(req.query.range), pickLang(req.query.lang))) });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
}
