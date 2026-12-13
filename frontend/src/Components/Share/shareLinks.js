// src/Components/Share/shareLinks.js
//
// Share links: https://<site>/s/<type>/<id>?lang=fr. The backend answers them
// (backend/apps/main/controllers/shareController.js) with a preview card
// (photo, title, price) for WhatsApp, Facebook, Telegram... and sends the
// person to the real page. Keep the types in step with the backend adapters.

import { siteUrl } from "../../native/platform";

export const SHARE_PAGES = {
    property: "/properties",
    roommate: "/roommates",
    establishment: "/establishments",
    vehicle: "/vehicles",
    part: "/vehicles/parts",
    worker: "/daily-worker",
    material: "/daily-worker/materials",
    driver: "/driver",
    transporter: "/transporter",
    courier: "/delivery-man",
    company: "/services-companies",
    restaurant: "/restaurants",
};

const shortLang = (lang) => {
    const code = String(lang || "").slice(0, 2);
    return ["en", "fr", "ar"].includes(code) ? code : "fr";
};

/** The link to share for an item. */
export function shareUrl(type, id, lang) {
    // The website's address, also inside the Android app (not https://localhost).
    return `${siteUrl()}/s/${encodeURIComponent(type)}/${encodeURIComponent(id)}?lang=${shortLang(lang)}`;
}

/** The page of the application for a share link (frontend fallback). */
export const sharedPagePath = (type, id) => (SHARE_PAGES[type] && id ? `${SHARE_PAGES[type]}/${id}` : "/");
