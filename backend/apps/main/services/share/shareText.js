// backend/apps/main/services/share/shareText.js
//
// Small helpers for the share adapters of every service: the few words a
// preview card needs (en / fr / ar), prices, photos, and "is the owner still
// allowed to be seen". Each service builds its own card in
// apps/<service>/services/shareAdapter.js with these.

import mongoose from "mongoose";
import User from "../../models/User.js";

export const SHARE_LANGS = ["en", "fr", "ar"];

const WORDS = {
    en: { mad: "MAD", perMonth: "/ month", perDay: "/ day", perNight: "/ night", perPerson: "/ person", from: "from", rooms: "rooms", forSale: "For sale", forRent: "For rent", km: "km", years: "years of experience", taxi: "Taxi driver", transporter: "Transporter", courier: "Delivery man", worker: "Daily worker", priceOnRequest: "Price on request", dishes: "dishes on the menu", seeOn: "See it on MultiServices" },
    fr: { mad: "DH", perMonth: "/ mois", perDay: "/ jour", perNight: "/ nuit", perPerson: "/ personne", from: "dès", rooms: "pièces", forSale: "À vendre", forRent: "À louer", km: "km", years: "ans d'expérience", taxi: "Chauffeur de taxi", transporter: "Transporteur", courier: "Livreur", worker: "Travailleur journalier", priceOnRequest: "Prix sur demande", dishes: "plats au menu", seeOn: "À voir sur MultiServices" },
    ar: { mad: "درهم", perMonth: "/ شهر", perDay: "/ يوم", perNight: "/ ليلة", perPerson: "/ للشخص", from: "ابتداءً من", rooms: "غرف", forSale: "للبيع", forRent: "للكراء", km: "كلم", years: "سنوات خبرة", taxi: "سائق طاكسي", transporter: "ناقل", courier: "موصل طلبات", worker: "عامل يومي", priceOnRequest: "السعر عند الطلب", dishes: "أطباق في القائمة", seeOn: "شاهده على MultiServices" },
};

export const pickLang = (value) => (SHARE_LANGS.includes(String(value)) ? String(value) : "fr");

/** The word of a key in a language (English if missing). */
export const word = (lang, key) => WORDS[lang]?.[key] ?? WORDS.en[key] ?? key;

/** "3 500 DH" / "3,500 MAD"; "" without a price. */
export function money(amount, lang) {
    const value = Number(amount);
    if (amount === null || amount === undefined || amount === "" || !Number.isFinite(value) || value <= 0) return "";
    const locale = lang === "en" ? "en-US" : "fr-FR";
    const text = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value).replace(/\u202f/g, "\u00a0");
    return `${text} ${word(lang, "mad")}`;
}

/** The first usable photo of a list of images (string, { path } or { url }). */
export function firstImage(...candidates) {
    for (const candidate of candidates.flat(2)) {
        const path = typeof candidate === "string" ? candidate : candidate?.path || candidate?.url || "";
        if (path && typeof path === "string" && !path.startsWith("blob:") && !path.startsWith("data:")) return path;
    }
    return "";
}

/** Joins the non-empty parts with " · ". */
export const joinParts = (...parts) => parts.flat().map((part) => String(part ?? "").trim()).filter(Boolean).join(" · ");

/** "Karim B." */
export const shortName = (firstName, lastName) => [String(firstName || "").trim(), lastName ? `${String(lastName).trim()[0]}.` : ""].filter(Boolean).join(" ");

export const isId = (value) => mongoose.isValidObjectId(value);

/** The owner of a listing: null when the account is gone or suspended (its listings are hidden). */
export async function visibleOwner(userId) {
    if (!userId || !isId(userId)) return null;
    const user = await User.findById(userId).select("firstName lastName profileImage accountStatus").lean();
    if (!user || user.accountStatus === "suspended") return null;
    return user;
}
