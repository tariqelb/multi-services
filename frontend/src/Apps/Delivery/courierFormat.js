// src/Apps/Delivery/courierFormat.js
// Choices (same as the backend courier/utils/deliveryOptions.js), labels and
// small helpers of the Delivery man pages.

import moroccanCities from "../../data/moroccanCities";
import { cityCenter } from "../../data/moroccoCityCenters";

// How he delivers, with a usual max weight (kg).
export const VEHICLE_TYPES = [
    { value: "onFoot", kg: 5, label: "On foot" },
    { value: "bicycle", kg: 10, label: "Bicycle" },
    { value: "scooter", kg: 20, label: "Scooter" },
    { value: "motorbike", kg: 30, label: "Motorbike" },
    { value: "car", kg: 150, label: "Car" },
    { value: "van", kg: 600, label: "Small van" },
];
export const VEHICLE_FEATURES = [
    { value: "thermalBag", label: "Thermal bag (hot / cold meals)" },
    { value: "bigBox", label: "Big delivery box" },
    { value: "fragileOk", label: "Fragile items OK" },
    { value: "cold", label: "Cold chain (cool box)" },
];
export const SERVICES = [
    { value: "parcels", label: "Parcels" },
    { value: "food", label: "Meals and restaurants" },
    { value: "groceries", label: "Groceries" },
    { value: "shopping", label: "Shopping" },
    { value: "documents", label: "Documents and letters" },
    { value: "pharmacy", label: "Pharmacy" },
    { value: "flowers", label: "Flowers and gifts" },
    { value: "keys", label: "Keys and small items" },
    { value: "other", label: "Other" },
];
export const EXTRAS = [
    { value: "cashOnDelivery", label: "Cash on delivery (collects the money)" },
    { value: "buyForMe", label: "Buys for you (advances the money)" },
    { value: "waitAndReturn", label: "Waits and brings back an answer" },
    { value: "night", label: "Delivers at night" },
];
export const AREAS = [
    { value: "city", label: "Inside the city" },
    { value: "nearby", label: "To nearby towns" },
    { value: "both", label: "Inside the city and to nearby towns" },
];
export const LOAD_SIZES = [
    { value: "envelope", label: "Envelope / very small" },
    { value: "small", label: "Small (fits in a bag)" },
    { value: "medium", label: "Medium (a box)" },
    { value: "large", label: "Large (needs a car or a van)" },
];
// 0 = Sunday, shown from Monday.
export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_LABELS = { 0: "Sun", 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };
export const JOB_STEPS = ["accepted", "toPickup", "pickedUp", "onTheWay", "delivered"];
const STEP_LABELS = { accepted: "Delivery man chosen", toPickup: "Going to pick up", pickedUp: "Picked up", onTheWay: "On the way", delivered: "Delivered", cancelled: "Cancelled" };
const NEXT_LABELS = { toPickup: "I am going to pick it up", pickedUp: "I picked it up", onTheWay: "On my way to deliver", delivered: "Delivered (enter the code)" };
export const JOB_NEXT = { accepted: "toPickup", toPickup: "pickedUp", pickedUp: "onTheWay", onTheWay: "delivered" };
export const CANCEL_REASONS = ["changedPlans", "foundOther", "tooExpensive", "dateChanged", "courierLate", "vehicleProblem", "clientAbsent", "shopClosed", "other"];
const REASON_LABELS = {
    changedPlans: "My plans changed",
    foundOther: "I found another solution",
    tooExpensive: "Too expensive",
    dateChanged: "The time changed",
    courierLate: "The delivery man is late",
    vehicleProblem: "Vehicle problem",
    clientAbsent: "Nobody to give / receive it",
    shopClosed: "The shop is closed / out of stock",
    other: "Other reason",
};

const labelOf = (list, value) => list.find((item) => item.value === value)?.label || value;
export const vehicleLabel = (t, value) => t(`deliveryApp.vehicles.${value}`, labelOf(VEHICLE_TYPES, value));
export const featureLabel = (t, value) => t(`deliveryApp.features.${value}`, labelOf(VEHICLE_FEATURES, value));
export const serviceLabel = (t, value) => t(`deliveryApp.services.${value}`, labelOf(SERVICES, value));
export const extraLabel = (t, value) => t(`deliveryApp.extras.${value}`, labelOf(EXTRAS, value));
export const areaLabel = (t, value) => t(`deliveryApp.areas.${value}`, labelOf(AREAS, value));
export const dayLabel = (t, value) => t(`deliveryApp.days.${value}`, DAY_LABELS[value] || String(value));
export const loadLabel = (t, value) => t(`deliveryApp.loads.${value}`, labelOf(LOAD_SIZES, value));
export const stepLabel = (t, value) => t(`deliveryApp.steps.${value}`, STEP_LABELS[value] || value);
export const nextLabel = (t, value) => t(`deliveryApp.next.${value}`, NEXT_LABELS[value] || value);
export const reasonLabel = (t, value) => t(`deliveryApp.reasons.${value}`, REASON_LABELS[value] || value);
export const defaultKg = (type) => VEHICLE_TYPES.find((item) => item.value === type)?.kg || 20;

export const langOf = (i18n) => {
    const code = String(i18n?.resolvedLanguage || i18n?.language || "en").slice(0, 2);
    return ["fr", "ar"].includes(code) ? code : "en";
};

export function cityName(city, lang) {
    const found = moroccanCities.find((item) => item.en.toLowerCase() === String(city || "").toLowerCase());
    if (!found) return city || "";
    return lang === "ar" ? found.ar || found.en : found.en;
}

export const fullName = (person) => person?.companyName || [person?.firstName, person?.lastName].filter(Boolean).join(" ") || person?.name || "";

const locale = (lang) => (lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB");
export const formatNumber = (value, lang) => new Intl.NumberFormat(locale(lang)).format(Number(value) || 0);
export const money = (t, value, lang) => `${formatNumber(value, lang)} ${t("deliveryApp.currency", "MAD")}`;
export const kg = (t, value, lang) => (Number(value) >= 1000 ? t("deliveryApp.tons", "{{value}} t", { value: formatNumber(Math.round(Number(value) / 100) / 10, lang) }) : t("deliveryApp.kg", "{{value}} kg", { value: formatNumber(value, lang) }));

export function formatDateTime(value, lang) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(locale(lang), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
    } catch {
        return "";
    }
}

export const placeText = (place, lang) => [place?.address, cityName(place?.city, lang)].filter(Boolean).join(", ");

/** Request status shown to the client: open, a courier chosen, the job step, closed. */
export function requestStatusLabel(t, request) {
    if (request.status === "accepted") return stepLabel(t, request.jobStatus || "accepted");
    return t(`deliveryApp.status.${request.status}`, { open: "Waiting for prices", expired: "Closed (no price accepted)", cancelled: "Cancelled" }[request.status] || request.status);
}
export const toneOf = (request) =>
    request.status === "open" ? "#2563EB" : request.jobStatus === "delivered" ? "#16A34A" : request.status === "accepted" && request.jobStatus !== "cancelled" ? "#0891B2" : "#64748B";

/** "Mon–Sat · 09:00–21:00". */
export function hoursText(t, courier) {
    const days = WEEK_DAYS.filter((day) => (courier?.workDays || []).includes(day));
    const daysText = days.length === 7 ? t("deliveryApp.everyDay", "Every day") : days.map((day) => dayLabel(t, day)).join(" ");
    return `${daysText} · ${courier?.workFrom || "09:00"}–${courier?.workTo || "21:00"}`;
}

/** Same estimate as the server: start + km × per km (+ urgent). null when he gives no price. */
export function estimatePrice(price = {}, { distanceKm = null, urgent = false } = {}) {
    if (price?.from == null) return null;
    let total = Number(price.from);
    if (distanceKm && price.perKm) total += distanceKm * price.perKm;
    if (urgent && price.urgent) total += price.urgent;
    return Math.round(total);
}

/** Straight-line distance in km between two { lat, lng } (null when one is missing). */
export function distanceKm(a, b) {
    if (a?.lat == null || b?.lat == null) return null;
    const rad = (value) => (value * Math.PI) / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

export const ADDRESS_LABELS = ["home", "work", "shop", "other"];

export const priceText = (t, courier, lang) =>
    courier?.price?.from != null
        ? [t("deliveryApp.card.from", "From {{price}}", { price: money(t, courier.price.from, lang) }), courier.price.perKm ? t("deliveryApp.card.perKm", "+ {{price}}/km", { price: money(t, courier.price.perKm, lang) }) : ""].filter(Boolean).join(" ")
        : "";

/** The city closest to a point (within 40 km), to also show the delivery men placed by their city. */
export function nearestCity(point) {
    let best = null;
    for (const city of moroccanCities) {
        const center = cityCenter(city.en);
        const km = center ? distanceKm(point, center) : null;
        if (km != null && km <= 40 && (!best || km < best.km)) best = { name: city.en, km };
    }
    return best?.name || "";
}
