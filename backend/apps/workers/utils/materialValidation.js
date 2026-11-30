// backend/apps/workers/utils/materialValidation.js
//
// Reads the "publish material" form and the buy / rent request. Pure functions (tested).

import {
    ADDRESS_MAX,
    BRAND_MAX,
    CATEGORY_IDS,
    CONDITIONS,
    CUSTOM_CATEGORY_MAX,
    DELIVERY_MODES,
    DELIVERY_NOTE_MAX,
    DESCRIPTION_MAX,
    MAX_DAYS_AHEAD,
    MAX_DURATION,
    MAX_PRICE,
    MAX_QUANTITY,
    MESSAGE_MAX,
    NEIGHBORHOOD_MAX,
    OFFER_BUY_UNITS,
    OTHER_CATEGORY,
    PRICE_FOR,
    RENT_UNITS,
    TITLE_MAX,
    WANTED_DESCRIPTION_MAX,
    WANTED_KINDS,
    WANTED_OPEN_DAYS,
    categoryById,
} from "./materialOptions.js";
import { cleanText, normalize } from "./workerValidation.js";
import { dayOf } from "./jobValidation.js";

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const yes = (value) => value === true || value === "true" || value === 1 || value === "1";
const asNumber = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const number = Number(String(value).replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(number) ? number : NaN;
};
const isLink = (value) => /^https?:\/\//i.test(value) && value.length <= 500;

/** A price field: required when `required`, else optional (null). */
function readPrice(value, field, errors, { required = false, label = "a price" } = {}) {
    const number = asNumber(value);
    if (number === null) {
        if (required) errors[field] = `Enter ${label}.`;
        return null;
    }
    if (Number.isNaN(number) || number <= 0 || number > MAX_PRICE) {
        errors[field] = "Enter a valid amount in MAD.";
        return null;
    }
    return Math.round(number);
}

function readInteger(value, field, errors, { min, max, fallback, message }) {
    const number = asNumber(value);
    if (number === null) return fallback;
    if (Number.isNaN(number) || !Number.isInteger(number) || number < min || number > max) {
        errors[field] = message;
        return fallback;
    }
    return number;
}

export function buildMaterialSearchText(data) {
    const category = categoryById(data.category);
    return normalize(
        [data.title, data.description, data.brand, data.model, data.customCategory, category?.en, category?.fr, category?.ar, category?.keywords, data.city, data.neighborhood]
            .filter(Boolean)
            .join(" ")
    ).slice(0, 4000);
}

/** The publish / edit form. */
export function buildMaterial(body = {}) {
    const errors = {};
    const data = {};

    data.title = cleanText(body.title, TITLE_MAX + 1, { line: true });
    if (data.title.length < 3) errors.title = "Give a short title (at least 3 characters).";
    else if (data.title.length > TITLE_MAX) errors.title = `Up to ${TITLE_MAX} characters.`;

    data.description = cleanText(body.description, DESCRIPTION_MAX + 1);
    if (data.description.length > DESCRIPTION_MAX) errors.description = `Up to ${DESCRIPTION_MAX} characters.`;

    data.category = String(body.category || "").trim();
    if (!CATEGORY_IDS.has(data.category)) errors.category = "Choose a category.";
    data.customCategory = data.category === OTHER_CATEGORY ? cleanText(body.customCategory, CUSTOM_CATEGORY_MAX + 1, { line: true }) : "";
    if (data.category === OTHER_CATEGORY && (data.customCategory.length < 3 || data.customCategory.length > CUSTOM_CATEGORY_MAX)) {
        errors.customCategory = "Type what it is (3 to 60 characters).";
    }

    data.brand = cleanText(body.brand, BRAND_MAX, { line: true });
    data.model = cleanText(body.model, BRAND_MAX, { line: true });
    data.condition = String(body.condition || "");
    if (!CONDITIONS.includes(data.condition)) errors.condition = "Choose the condition.";

    // Quantity: one item, or several (price for each one or for the whole lot).
    data.quantity = readInteger(body.quantity, "quantity", errors, { min: 1, max: MAX_QUANTITY, fallback: 1, message: `From 1 to ${MAX_QUANTITY}.` });
    data.priceFor = data.quantity > 1 ? pick(body.priceFor, PRICE_FOR, "unit") : "unit";

    // Sale and / or rent.
    const sale = body.forSale || {};
    const rent = body.forRent || {};
    const saleOn = yes(sale.enabled);
    const rentOn = yes(rent.enabled);
    if (!saleOn && !rentOn) errors.mode = "Choose for sale, for rent, or both.";

    data.forSale = { enabled: saleOn, price: null, negotiable: false };
    if (saleOn) {
        data.forSale.price = readPrice(sale.price, "forSale.price", errors, { required: true, label: "the sale price" });
        data.forSale.negotiable = yes(sale.negotiable);
    }

    data.forRent = { enabled: rentOn, price: null, unit: "day", deposit: null, minDuration: 1 };
    if (rentOn) {
        data.forRent.unit = pick(rent.unit, RENT_UNITS, "day");
        data.forRent.price = readPrice(rent.price, "forRent.price", errors, { required: true, label: "the rent price" });
        data.forRent.deposit = readPrice(rent.deposit, "forRent.deposit", errors);
        data.forRent.minDuration = readInteger(rent.minDuration, "forRent.minDuration", errors, {
            min: 1,
            max: MAX_DURATION,
            fallback: 1,
            message: `From 1 to ${MAX_DURATION}.`,
        });
    }

    // Delivery
    const delivery = body.delivery || {};
    data.delivery = { mode: pick(delivery.mode, DELIVERY_MODES, "pickup"), fee: null, note: "" };
    if (data.delivery.mode === "fee") data.delivery.fee = readPrice(delivery.fee, "delivery.fee", errors, { required: true, label: "the delivery fee" });
    if (data.delivery.mode !== "pickup") data.delivery.note = cleanText(delivery.note, DELIVERY_NOTE_MAX, { line: true });

    // Where: the city is public; the address and map link only for accepted requests.
    data.city = cleanText(body.city, 60, { line: true });
    if (!data.city) errors.city = "Choose the city.";
    data.neighborhood = cleanText(body.neighborhood, NEIGHBORHOOD_MAX, { line: true });
    data.address = cleanText(body.address, ADDRESS_MAX, { line: true });
    data.mapLink = String(body.mapLink || "").trim();
    if (data.mapLink && !isLink(data.mapLink)) errors.mapLink = "Paste a Google Maps link (https://…).";

    data.searchText = buildMaterialSearchText(data);
    return { data, errors };
}

/** Buy / rent request from another user. */
export function buildMaterialRequest(body = {}, material, now = new Date()) {
    const errors = {};
    const data = {};

    const canBuy = Boolean(material?.forSale?.enabled);
    const canRent = Boolean(material?.forRent?.enabled);
    data.kind = String(body.kind || (canBuy ? "buy" : "rent"));
    if ((data.kind === "buy" && !canBuy) || (data.kind === "rent" && !canRent) || !["buy", "rent"].includes(data.kind)) {
        errors.kind = canBuy && canRent ? "Choose buy or rent." : canBuy ? "This material is for sale only." : "This material is for rent only.";
    }

    const available = Math.max(1, Number(material?.quantity) || 1);
    // A lot (sold or rented as a whole): the quantity is the full lot.
    if (material?.priceFor === "lot") data.quantity = available;
    else {
        data.quantity = readInteger(body.quantity, "quantity", errors, {
            min: 1,
            max: available,
            fallback: 1,
            message: available > 1 ? `From 1 to ${available}.` : "Only 1 available.",
        });
    }

    data.startDate = null;
    data.duration = null;
    if (data.kind === "rent" && canRent) {
        const today = dayOf(now.toISOString());
        const start = dayOf(body.startDate);
        const latest = new Date(today);
        latest.setUTCDate(latest.getUTCDate() + MAX_DAYS_AHEAD);
        if (!start) errors.startDate = "Choose the start date.";
        else if (start < today) errors.startDate = "The date has passed.";
        else if (start > latest) errors.startDate = "Up to one year ahead.";
        else data.startDate = start;

        const min = material.forRent.minDuration || 1;
        data.duration = readInteger(body.duration, "duration", errors, { min, max: MAX_DURATION, fallback: min, message: `From ${min} to ${MAX_DURATION}.` });
    }

    data.delivery = Boolean(material?.delivery?.mode && material.delivery.mode !== "pickup" && yes(body.delivery));

    data.message = cleanText(body.message, MESSAGE_MAX + 1);
    if (data.message.length > MESSAGE_MAX) errors.message = `Up to ${MESSAGE_MAX} characters.`;

    return { data, errors };
}

/** Estimated total of a request, for both sides (MAD); null when unknown. */
export function requestTotal(material, request) {
    if (!material || !request) return null;
    if (request.kind === "buy") {
        const price = material.forSale?.price;
        if (!price) return null;
        return material.priceFor === "lot" ? price : price * (request.quantity || 1);
    }
    const price = material.forRent?.price;
    if (!price || !request.duration) return null;
    const each = material.priceFor === "lot" ? price : price * (request.quantity || 1);
    return each * request.duration;
}

/* --------------------------------------------------
   Wanted ads and offers
-------------------------------------------------- */

/** "I am looking for…" form. expiresAt: 30 days from now. */
export function buildWanted(body = {}, now = new Date()) {
    const errors = {};
    const data = {};

    data.title = cleanText(body.title, TITLE_MAX + 1, { line: true });
    if (data.title.length < 3) errors.title = "Say what you are looking for (at least 3 characters).";
    else if (data.title.length > TITLE_MAX) errors.title = `Up to ${TITLE_MAX} characters.`;

    data.description = cleanText(body.description, WANTED_DESCRIPTION_MAX + 1);
    if (data.description.length > WANTED_DESCRIPTION_MAX) errors.description = `Up to ${WANTED_DESCRIPTION_MAX} characters.`;

    data.category = String(body.category || "").trim();
    if (!CATEGORY_IDS.has(data.category)) errors.category = "Choose a category.";
    data.customCategory = data.category === OTHER_CATEGORY ? cleanText(body.customCategory, CUSTOM_CATEGORY_MAX + 1, { line: true }) : "";
    if (data.category === OTHER_CATEGORY && (data.customCategory.length < 3 || data.customCategory.length > CUSTOM_CATEGORY_MAX)) {
        errors.customCategory = "Type what it is (3 to 60 characters).";
    }

    data.kind = pick(body.kind, WANTED_KINDS, "");
    if (!data.kind) errors.kind = "Buy, rent, or either?";

    // Accepted conditions (none = any).
    const conditions = Array.isArray(body.conditions) ? body.conditions : [];
    data.conditions = [...new Set(conditions.filter((value) => CONDITIONS.includes(value)))];

    data.quantity = readInteger(body.quantity, "quantity", errors, { min: 1, max: MAX_QUANTITY, fallback: 1, message: `From 1 to ${MAX_QUANTITY}.` });
    data.budget = readPrice(body.budget, "budget", errors);

    // Rent: from when, how long (optional).
    data.neededFrom = null;
    data.duration = null;
    data.durationUnit = pick(body.durationUnit, RENT_UNITS, "day");
    if (data.kind !== "buy") {
        if (body.neededFrom) {
            const today = dayOf(now.toISOString());
            const start = dayOf(body.neededFrom);
            const latest = new Date(today);
            latest.setUTCDate(latest.getUTCDate() + MAX_DAYS_AHEAD);
            if (!start) errors.neededFrom = "Invalid date.";
            else if (start < today) errors.neededFrom = "The date has passed.";
            else if (start > latest) errors.neededFrom = "Up to one year ahead.";
            else data.neededFrom = start;
        }
        data.duration = readInteger(body.duration, "duration", errors, { min: 1, max: MAX_DURATION, fallback: null, message: `From 1 to ${MAX_DURATION}.` });
    }

    data.delivery = yes(body.delivery);
    data.city = cleanText(body.city, 60, { line: true });
    if (!data.city) errors.city = "Choose the city.";
    data.neighborhood = cleanText(body.neighborhood, NEIGHBORHOOD_MAX, { line: true });

    data.searchText = buildMaterialSearchText(data);
    const expires = new Date(now);
    expires.setUTCDate(expires.getUTCDate() + WANTED_OPEN_DAYS);
    data.expiresAt = expires;
    return { data, errors };
}

/** An owner's offer on a wanted ad. */
export function buildOffer(body = {}, wanted) {
    const errors = {};
    const data = {};

    const allowed = wanted?.kind === "either" ? ["buy", "rent"] : [wanted?.kind];
    data.kind = String(body.kind || allowed[0] || "");
    if (!allowed.includes(data.kind)) errors.kind = wanted?.kind === "buy" ? "This person wants to buy." : "This person wants to rent.";

    data.price = readPrice(body.price, "price", errors, { required: true, label: "your price" });
    const units = data.kind === "rent" ? RENT_UNITS : OFFER_BUY_UNITS;
    data.priceUnit = pick(body.priceUnit, units, data.kind === "rent" ? "day" : "total");

    data.condition = String(body.condition || "");
    if (!CONDITIONS.includes(data.condition)) errors.condition = "Choose the condition.";

    data.delivery = yes(body.delivery);
    data.message = cleanText(body.message, MESSAGE_MAX + 1);
    if (data.message.length > MESSAGE_MAX) errors.message = `Up to ${MESSAGE_MAX} characters.`;

    // One of my listings (checked by the controller).
    const listing = String(body.materialId || "");
    data.materialId = /^[a-f\d]{24}$/i.test(listing) ? listing : null;
    return { data, errors };
}
