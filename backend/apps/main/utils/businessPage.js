// backend/apps/main/utils/businessPage.js
//
// Shared by the business pages (Services & Companies, Snacks & Restaurants):
// reading form values, links, opening hours and "open now" in Morocco time,
// the contacts each page shows or hides, and its social media.

import { contactFromOwner } from "./ownerContact.js";

export const SOCIAL_NETWORKS = ["facebook", "instagram", "linkedin", "tiktok", "youtube", "x"];
// How clients reach the business: each one is shown or hidden on the page.
export const CONTACT_CHANNELS = ["phone", "whatsapp", "email"];
export const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6]; // 0 = Sunday

export const text = (value, max) => String(value ?? "").trim().slice(0, max);
export const number = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const result = Number(value);
    return Number.isFinite(result) ? result : null;
};
export const int = (value) => {
    const result = number(value);
    return result === null ? null : Math.round(result);
};
export const pick = (values, allowed) => [...new Set((Array.isArray(values) ? values : []).filter((value) => allowed.includes(value)))];
export const yes = (value) => value === true || value === "true";
export const cleanList = (values, max, length = 60) => [...new Set((Array.isArray(values) ? values : []).map((value) => text(value, length)).filter(Boolean))].slice(0, max);
const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;
export const phone = (value) => text(value, 20).replace(/[^\d+ ]/g, "");
export const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

/** "https://..." only (a site, a social page); "" otherwise. */
export function cleanUrl(value) {
    let url = text(value, 300);
    if (!url) return "";
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try {
        const parsed = new URL(url);
        return ["http:", "https:"].includes(parsed.protocol) && parsed.hostname.includes(".") ? parsed.toString() : "";
    } catch {
        return "";
    }
}

/** Lowercase, no accents: for the word search. */
export const normalize = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

export const toMinutes = (value) => {
    const [h, m] = String(value || "00:00").split(":").map(Number);
    return h * 60 + m;
};

/** Opening hours: [{ day, open, close }] (several per day for split hours, close after open). */
export function cleanHours(values) {
    const list = (Array.isArray(values) ? values : [])
        .map((item) => ({ day: Number(item?.day), open: text(item?.open, 5), close: text(item?.close, 5) }))
        .filter((item) => WEEK_DAYS.includes(item.day) && HOUR.test(item.open) && HOUR.test(item.close) && toMinutes(item.close) > toMinutes(item.open));
    return list.sort((a, b) => a.day - b.day || toMinutes(a.open) - toMinutes(b.open)).slice(0, 21);
}

/* --------------------------------------------------
   Time in Morocco
-------------------------------------------------- */

const ZONE = "Africa/Casablanca";

/** Minutes to add to UTC to get the time in Morocco at this moment. */
export function zoneOffsetMinutes(date) {
    const local = new Date(date.toLocaleString("en-US", { timeZone: ZONE }));
    const utc = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
    return Math.round((local.getTime() - utc.getTime()) / 60000);
}

/** { day: 0-6, minutes, date: "YYYY-MM-DD" } of a moment, in Morocco. */
export function moroccoClock(now = new Date()) {
    const local = new Date(now.getTime() + zoneOffsetMinutes(now) * 60000);
    return { day: local.getUTCDay(), minutes: local.getUTCHours() * 60 + local.getUTCMinutes(), date: local.toISOString().slice(0, 10) };
}

/** Is this branch open now? (null when it gives no hours) */
export function openNow(hours = [], now = new Date()) {
    if (!hours.length) return null;
    const { day, minutes } = moroccoClock(now);
    return hours.some((item) => item.day === day && minutes >= toMinutes(item.open) && minutes < toMinutes(item.close));
}

/* --------------------------------------------------
   Contacts and social media
-------------------------------------------------- */

/** Which contacts are shown on the page (all by default). */
export function readContactVisibility(value = {}) {
    const source = value && typeof value === "object" ? value : {};
    return Object.fromEntries(CONTACT_CHANNELS.map((key) => [key, source[key] === undefined ? true : yes(source[key])]));
}

/** Social pages: https links only, "" when invalid. */
export const cleanSocials = (socials = {}) => Object.fromEntries(SOCIAL_NETWORKS.map((key) => [key, cleanUrl((socials || {})[key])]));

/** Pages saved before the toggles existed had "contactPreference" (both / call / whatsapp). */
export function visibilityOf(profile = {}) {
    if (profile.contactVisibility) return readContactVisibility(profile.contactVisibility);
    return { phone: profile.contactPreference !== "whatsapp", whatsapp: profile.contactPreference !== "call", email: true };
}

export const socialsOf = (profile = {}) => Object.fromEntries(SOCIAL_NETWORKS.map((key) => [key, profile.socials?.[key] || ""]).filter(([, url]) => url));

/**
 * What a visitor sees to reach the business (pure, tested). The phone is the
 * business phone, else the owner's account phone; WhatsApp is the owner's
 * account number. Hidden ones are "".
 */
export function contactOf(profile = {}, owner = null) {
    const visible = visibilityOf(profile);
    const account = owner ? contactFromOwner(owner) : { phone: "", whatsappNumber: "" };
    return {
        phone: visible.phone ? profile.businessPhone || account.phone || "" : "",
        whatsappNumber: visible.whatsapp ? account.whatsappNumber || "" : "",
        email: visible.email ? profile.email || "" : "",
        website: profile.website || "",
        socials: socialsOf(profile),
    };
}

/** At least one way to reach the business is shown. */
export function hasReachableContact(contact) {
    return Boolean(contact.phone || contact.whatsappNumber || contact.email || contact.website || Object.keys(contact.socials || {}).length);
}
