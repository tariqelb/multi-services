// backend/apps/courier/utils/deliveryValidation.js
// Reading and checking the forms of the Delivery man service (pure, tested).

import { randomInt } from "node:crypto";

import {
    ADDRESS_LABELS,
    CANCEL_REASONS,
    CONTACT_PREFERENCES,
    LIMITS,
    LOAD_SIZES,
    SERVICE_AREAS,
    DELIVERY_EXTRAS,
    DELIVERY_SERVICES,
    VEHICLE_FEATURES,
    VEHICLE_TYPES,
    WEEK_DAYS,
} from "./deliveryOptions.js";
import { cleanPoint, distanceKm, sameArea, sameCity } from "../../main/utils/places.js";
import { PRICE_KEYS, suggestDeliveryPrice } from "../services/deliveryPricing.js";

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const number = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const result = Number(value);
    return Number.isFinite(result) ? result : null;
};
const int = (value) => {
    const result = number(value);
    return result === null ? null : Math.round(result);
};
const pick = (values, allowed) => [...new Set((Array.isArray(values) ? values : []).filter((value) => allowed.includes(value)))];
const yes = (value) => value === true || value === "true";
const cleanList = (values, max, length = 60) => [...new Set((Array.isArray(values) ? values : []).map((value) => text(value, length)).filter(Boolean))].slice(0, max);
const HOUR = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Lowercase, no accents: for the word search. */
export const normalize = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

/* --------------------------------------------------
   Delivery man profile
-------------------------------------------------- */

export function buildCourierProfile(body = {}) {
    const errors = {};
    const firstName = text(body.firstName, 50);
    const baseCity = text(body.baseCity, 60);
    const serviceArea = SERVICE_AREAS.includes(body.serviceArea) ? body.serviceArea : "";
    const vehicle = body.vehicle || {};
    const type = VEHICLE_TYPES.includes(vehicle.type) ? vehicle.type : "";
    const capacityKg = int(vehicle.capacityKg);
    const volumeL = int(vehicle.volumeL);
    const services = pick(body.services, DELIVERY_SERVICES);
    const extras = pick(body.extras, DELIVERY_EXTRAS);
    const price = body.price || {};
    const prices = Object.fromEntries(PRICE_KEYS.map((key) => [key, number(price[key])]));
    const workDays = pick((Array.isArray(body.workDays) ? body.workDays : []).map(Number), WEEK_DAYS).sort();
    const workFrom = HOUR.test(String(body.workFrom || "")) ? body.workFrom : "";
    const workTo = HOUR.test(String(body.workTo || "")) ? body.workTo : "";
    const maxAdvance = int(body.maxAdvance) ?? 0;

    if (!firstName) errors.firstName = "Enter your first name.";
    if (!baseCity) errors.baseCity = "Choose the city where you work.";
    if (!serviceArea) errors.serviceArea = "Choose where you deliver: inside the city, to nearby towns, or both.";
    if (!type) errors["vehicle.type"] = "Choose how you deliver (on foot, bike, motorbike...).";
    if (capacityKg === null || capacityKg < 1 || capacityKg > LIMITS.maxCapacityKg) errors["vehicle.capacityKg"] = `The most you can carry, in kg (1 to ${LIMITS.maxCapacityKg}).`;
    if (volumeL !== null && (volumeL < 1 || volumeL > LIMITS.maxVolumeL)) errors["vehicle.volumeL"] = `Box size: 1 to ${LIMITS.maxVolumeL} litres.`;
    if (!services.length) errors.services = "Choose at least one thing you deliver.";
    if (!workDays.length) errors.workDays = "Choose the days you work.";
    if (!workFrom || !workTo) errors.workFrom = "Choose your working hours.";
    for (const [key, value] of Object.entries(prices)) if (value !== null && (value < 0 || value > LIMITS.maxPrice)) errors[`price.${key}`] = "Enter a valid price.";
    // Prices are set in Settings → My services (round 101); an old form may still send them.
    if (maxAdvance < 0 || maxAdvance > LIMITS.maxAdvance) errors.maxAdvance = `Up to ${LIMITS.maxAdvance} MAD.`;

    const data = {
        firstName,
        lastName: text(body.lastName, 50),
        companyName: text(body.companyName, 80),
        bio: text(body.bio, 800),
        contactPreference: CONTACT_PREFERENCES.includes(body.contactPreference) ? body.contactPreference : "both",
        baseCity,
        neighbourhoods: cleanList(body.neighbourhoods, LIMITS.maxNeighbourhoods),
        serviceArea: serviceArea || "city",
        intercityCities: serviceArea === "city" ? [] : cleanList(body.intercityCities, LIMITS.maxNearbyCities).filter((city) => !sameCity(city, baseCity)),
        workDays,
        workFrom: workFrom || "09:00",
        workTo: workTo || "21:00",
        vehicle: {
            type: type || "motorbike",
            make: text(vehicle.make, 40),
            model: text(vehicle.model, 40),
            capacityKg: capacityKg ?? 0,
            volumeL,
            features: pick(vehicle.features, VEHICLE_FEATURES),
            plate: text(vehicle.plate, 20),
        },
        services,
        // "Buy for me" goes with the amount he can advance.
        extras: maxAdvance > 0 ? [...new Set([...extras, "buyForMe"])] : extras.filter((extra) => extra !== "buyForMe"),
        maxAdvance: Math.max(0, Math.min(maxAdvance, LIMITS.maxAdvance)),
        ...(body.price ? { price: Object.fromEntries(Object.entries(prices).map(([key, value]) => [key, value === null ? null : Math.round(value * 10) / 10])) } : {}),
        shareLocation: body.shareLocation === undefined ? true : yes(body.shareLocation),
        keepImages: (Array.isArray(body.keepImages) ? body.keepImages : []).map((name) => text(name, 200)).filter(Boolean),
    };
    data.searchText = normalize([data.firstName, data.lastName, data.companyName, data.baseCity, ...data.neighbourhoods, ...data.intercityCities, data.vehicle.make, data.vehicle.model, data.bio].filter(Boolean).join(" "));
    return { data, errors };
}

/** Is he working at this moment (his days and hours, Morocco time)? */
export function worksNow(profile, now = new Date()) {
    const local = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Casablanca" }));
    const day = local.getDay();
    const minutes = local.getHours() * 60 + local.getMinutes();
    const toMinutes = (value) => {
        const [h, m] = String(value || "00:00").split(":").map(Number);
        return h * 60 + m;
    };
    const from = toMinutes(profile.workFrom || "09:00");
    const to = toMinutes(profile.workTo || "21:00");
    if (!(profile.workDays || []).includes(day) && !(to < from && (profile.workDays || []).includes((day + 6) % 7))) return false;
    return to >= from ? minutes >= from && minutes < to : minutes >= from || minutes < to;
}

/**
 * Price of a delivery with a delivery man's prices: start + road km x per km
 * (+ urgent, + night, + medium/large load, + buy for me, + wait and return).
 * null when he gives no price. (Old callers: amount only.)
 */
export function estimatePrice(price = {}, options = {}) {
    return suggestDeliveryPrice(price, options)?.amount ?? null;
}

/**
 * PATCH /me/pricing body -> { values } or { errors }. Empty = not set (null).
 * Only the keys sent are changed.
 */
export function readCourierPricing(body = {}) {
    const values = {};
    const errors = {};
    for (const key of PRICE_KEYS) {
        if (!(key in body)) continue;
        const value = body[key] === "" || body[key] === null ? null : number(body[key]);
        if (body[key] !== "" && body[key] !== null && (value === null || value < 0 || value > LIMITS.maxPrice)) errors[key] = "Enter a valid price.";
        else values[key] = value === null ? null : Math.round(value * 10) / 10;
    }
    return Object.keys(errors).length ? { errors } : { values };
}

/* --------------------------------------------------
   Delivery request (client)
-------------------------------------------------- */

function readPlace(value = {}, name, errors) {
    const place = value && typeof value === "object" ? value : {};
    const point = cleanPoint(place);
    const data = {
        city: text(place.city, 60),
        address: text(place.address, 160),
        lat: point?.lat ?? null,
        lng: point?.lng ?? null,
        contactName: text(place.contactName, 60),
        contactPhone: text(place.contactPhone, 20).replace(/[^\d+ ]/g, ""),
    };
    if (!data.city) errors[`${name}.city`] = "Choose the city.";
    if (!data.address && data.lat === null) errors[`${name}.address`] = "Say where exactly (address, shop, or a pin on the map).";
    return data;
}

/** When a request stops waiting for prices. */
export function requestExpiry({ when, scheduledAt }, now = new Date()) {
    if (when === "scheduled" && scheduledAt) return new Date(new Date(scheduledAt).getTime() - LIMITS.scheduledCloseMinutes * 60000);
    return new Date(now.getTime() + LIMITS.nowOpenHours * 3600000);
}

/** 4 digits the client gives to the recipient. */
export const newDeliveryCode = () => String(randomInt(0, 10 ** LIMITS.codeLength)).padStart(LIMITS.codeLength, "0");

export function buildDeliveryRequest(body = {}, now = new Date()) {
    const errors = {};
    const pickup = readPlace(body.pickup, "pickup", errors);
    const destination = readPlace(body.destination, "destination", errors);
    const category = DELIVERY_SERVICES.includes(body.category) ? body.category : "";
    const description = text(body.description, 600);
    const when = body.when === "scheduled" ? "scheduled" : "now";
    const scheduledAt = when === "scheduled" && body.scheduledAt ? new Date(body.scheduledAt) : null;
    const weightKg = number(body.weightKg);
    const budget = number(body.budget);
    const errand = body.errand || {};
    const buy = yes(errand.buy);
    const amount = number(errand.amount);
    const cashToCollect = number(body.cashToCollect) || null; // 0 = nothing to collect

    if (!category) errors.category = "Choose what to deliver.";
    if (description.length < 3) errors.description = "Say what it is (a parcel, a meal, keys...).";
    if (when === "scheduled") {
        if (!scheduledAt || Number.isNaN(scheduledAt.getTime())) errors.scheduledAt = "Choose the date and time.";
        else if (scheduledAt.getTime() < now.getTime() + (LIMITS.scheduledCloseMinutes + 15) * 60000) errors.scheduledAt = "Choose a time at least 45 minutes from now, or choose “Now”.";
        else if (scheduledAt.getTime() > now.getTime() + LIMITS.maxDaysAhead * 86400000) errors.scheduledAt = `Choose a date in the next ${LIMITS.maxDaysAhead} days.`;
    }
    if (weightKg !== null && (weightKg <= 0 || weightKg > LIMITS.maxCapacityKg)) errors.weightKg = "Enter an approximate weight in kg.";
    if (budget !== null && (budget < 1 || budget > LIMITS.maxPrice)) errors.budget = "Enter a valid budget, or leave it empty.";
    if (buy) {
        if (text(errand.items, 500).length < 3) errors["errand.items"] = "Say what to buy.";
        if (amount === null || amount < 1 || amount > LIMITS.maxAdvance) errors["errand.amount"] = `About how much it costs (up to ${LIMITS.maxAdvance} MAD).`;
    }
    if (cashToCollect !== null && (cashToCollect < 1 || cashToCollect > LIMITS.maxCash)) errors.cashToCollect = "Enter the amount to collect, or leave it empty.";

    const kind = pickup.city && destination.city && !sameArea(pickup.city, destination.city) ? "intercity" : "city";
    const data = {
        pickup,
        destination,
        kind,
        distanceKm: distanceKm(pickup, destination),
        when,
        scheduledAt: when === "scheduled" ? scheduledAt : null,
        flexibleDate: false,
        category: category || "other",
        description,
        weightKg: weightKg === null ? null : Math.round(weightKg * 10) / 10,
        loadSize: LOAD_SIZES.includes(body.loadSize) ? body.loadSize : "small",
        urgent: when === "now" && yes(body.urgent),
        errand: buy ? { buy: true, shop: text(errand.shop, 120), items: text(errand.items, 500), amount: amount === null ? null : Math.round(amount) } : { buy: false, shop: "", items: "", amount: null },
        cashToCollect: cashToCollect === null ? null : Math.round(cashToCollect),
        extras: [],
        vehicleType: VEHICLE_TYPES.includes(body.vehicleType) ? body.vehicleType : "",
        budget: budget === null ? null : Math.round(budget),
        note: text(body.note, 400),
        estimate: number(body.estimate) === null ? null : Math.round(number(body.estimate)),
    };
    data.expiresAt = requestExpiry(data, now);
    return { data, errors };
}

/* --------------------------------------------------
   Offer (delivery man)
-------------------------------------------------- */

export function buildOffer(body = {}, request = {}, now = new Date()) {
    const errors = {};
    const price = number(body.price);
    const availableAt = body.availableAt ? new Date(body.availableAt) : null;
    if (price === null || price < 1 || price > LIMITS.maxPrice) errors.price = "Enter your price in MAD.";
    if (availableAt && Number.isNaN(availableAt.getTime())) errors.availableAt = "Choose a valid time.";
    else if (availableAt && availableAt.getTime() < now.getTime() - 3600000) errors.availableAt = "Choose a time from now on.";
    return {
        data: {
            price: price === null ? null : Math.round(price),
            availableAt: availableAt || (request.when === "scheduled" ? request.scheduledAt : null),
            message: text(body.message, 300),
        },
        errors,
    };
}

export const cancelReason = (value) => (CANCEL_REASONS.includes(value) ? value : "other");

/* --------------------------------------------------
   Saved address (client)
-------------------------------------------------- */

export function buildAddress(body = {}) {
    const errors = {};
    const place = readPlace(body, "address", errors);
    const data = {
        label: ADDRESS_LABELS.includes(body.label) ? body.label : "other",
        name: text(body.name, 40),
        ...place,
    };
    if (errors["address.city"]) errors.city = errors["address.city"];
    if (errors["address.address"]) errors.address = errors["address.address"];
    delete errors["address.city"];
    delete errors["address.address"];
    return { data, errors };
}
