// src/Apps/Transporter/transporterFormat.js
// Choices (same as the backend transportOptions.js), labels and small helpers
// of the Transporter pages.

import moroccanCities from "../../data/moroccanCities";

// Vehicles, from the smallest to the biggest, with a usual capacity (kg).
export const VEHICLE_TYPES = [
    { value: "tricycle", kg: 500, label: "Tricycle (triporteur)" },
    { value: "car", kg: 300, label: "Car / small utility" },
    { value: "pickup", kg: 1000, label: "Pickup" },
    { value: "van", kg: 1500, label: "Van" },
    { value: "smallTruck", kg: 3500, label: "Small truck" },
    { value: "truck", kg: 8000, label: "Truck" },
    { value: "bigTruck", kg: 20000, label: "Big truck / semi-trailer" },
    { value: "flatbed", kg: 5000, label: "Flatbed (plateau)" },
    { value: "tow", kg: 3500, label: "Tow truck (dépanneuse)" },
];
export const VEHICLE_FEATURES = [
    { value: "covered", label: "Covered (bâché)" },
    { value: "refrigerated", label: "Refrigerated" },
    { value: "tailLift", label: "Tail lift" },
    { value: "crane", label: "Crane" },
    { value: "straps", label: "Straps and blankets" },
];
export const SERVICES = [
    { value: "houseMove", label: "House move" },
    { value: "furniture", label: "Furniture" },
    { value: "appliances", label: "Appliances" },
    { value: "goods", label: "Goods and merchandise" },
    { value: "materials", label: "Building materials" },
    { value: "farm", label: "Farm produce" },
    { value: "officeMove", label: "Office move" },
    { value: "parcels", label: "Parcels and luggage" },
    { value: "rubbish", label: "Rubbish removal" },
    { value: "vehicles", label: "Cars and motorbikes" },
    { value: "other", label: "Other" },
];
export const EXTRAS = [
    { value: "helpers", label: "Helpers to load" },
    { value: "disassembly", label: "Take apart and put back furniture" },
    { value: "packing", label: "Packing" },
    { value: "storage", label: "Storage" },
];
export const AREAS = [
    { value: "city", label: "Inside the city" },
    { value: "intercity", label: "City to city" },
    { value: "both", label: "Inside the city and city to city" },
];
export const PRICE_UNITS = [
    { value: "trip", label: "per trip" },
    { value: "hour", label: "per hour" },
    { value: "day", label: "per day" },
    { value: "km", label: "per km" },
];
export const LOAD_SIZES = [
    { value: "few", label: "A few items" },
    { value: "small", label: "Small load (a tricycle or a car)" },
    { value: "medium", label: "Medium load (a van)" },
    { value: "large", label: "Large load (a truck)" },
    { value: "full", label: "A full house" },
];
export const JOB_STEPS = ["accepted", "onTheWay", "loading", "onTheRoad", "delivered"];
const STEP_LABELS = { accepted: "Transporter chosen", onTheWay: "On the way", loading: "Loading", onTheRoad: "On the road", delivered: "Delivered", cancelled: "Cancelled" };
const NEXT_LABELS = { onTheWay: "I am on my way", loading: "Loading started", onTheRoad: "On the road", delivered: "Delivered" };
export const JOB_NEXT = { accepted: "onTheWay", onTheWay: "loading", loading: "onTheRoad", onTheRoad: "delivered" };
export const CANCEL_REASONS = ["changedPlans", "foundOther", "tooExpensive", "dateChanged", "transporterLate", "vehicleProblem", "clientAbsent", "other"];
const REASON_LABELS = {
    changedPlans: "My plans changed",
    foundOther: "I found another solution",
    tooExpensive: "Too expensive",
    dateChanged: "The date changed",
    transporterLate: "The transporter is late",
    vehicleProblem: "Vehicle problem",
    clientAbsent: "The client is not there",
    other: "Other reason",
};

const labelOf = (list, value) => list.find((item) => item.value === value)?.label || value;
export const vehicleLabel = (t, value) => t(`transporterApp.vehicles.${value}`, labelOf(VEHICLE_TYPES, value));
export const featureLabel = (t, value) => t(`transporterApp.features.${value}`, labelOf(VEHICLE_FEATURES, value));
export const serviceLabel = (t, value) => t(`transporterApp.services.${value}`, labelOf(SERVICES, value));
export const extraLabel = (t, value) => t(`transporterApp.extras.${value}`, labelOf(EXTRAS, value));
export const areaLabel = (t, value) => t(`transporterApp.areas.${value}`, labelOf(AREAS, value));
export const unitLabel = (t, value) => t(`transporterApp.units.${value}`, labelOf(PRICE_UNITS, value));
export const loadLabel = (t, value) => t(`transporterApp.loads.${value}`, labelOf(LOAD_SIZES, value));
export const stepLabel = (t, value) => t(`transporterApp.steps.${value}`, STEP_LABELS[value] || value);
export const nextLabel = (t, value) => t(`transporterApp.next.${value}`, NEXT_LABELS[value] || value);
export const reasonLabel = (t, value) => t(`transporterApp.reasons.${value}`, REASON_LABELS[value] || value);
export const defaultKg = (type) => VEHICLE_TYPES.find((item) => item.value === type)?.kg || 1000;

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
export const money = (t, value, lang) => `${formatNumber(value, lang)} ${t("transporterApp.currency", "MAD")}`;
export const kg = (t, value, lang) => (Number(value) >= 1000 ? t("transporterApp.tons", "{{value}} t", { value: formatNumber(Math.round(Number(value) / 100) / 10, lang) }) : t("transporterApp.kg", "{{value}} kg", { value: formatNumber(value, lang) }));

export function formatDateTime(value, lang) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(locale(lang), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
    } catch {
        return "";
    }
}

export const placeText = (place, lang) => [place?.address, cityName(place?.city, lang)].filter(Boolean).join(", ");

export const floorText = (t, place) =>
    place?.floor > 0
        ? `${t("transporterApp.place.floorN", "Floor {{count}}", { count: place.floor })} · ${place.elevator ? t("transporterApp.place.lift", "lift") : t("transporterApp.place.noLift", "no lift")}`
        : place?.floor < 0
          ? t("transporterApp.place.basement", "Basement")
          : t("transporterApp.place.ground", "Ground floor");

/** Request status shown to the client: open, a transporter chosen, the job step, closed. */
export function requestStatusLabel(t, request) {
    if (request.status === "accepted") return stepLabel(t, request.jobStatus || "accepted");
    return t(`transporterApp.status.${request.status}`, { open: "Waiting for prices", expired: "Closed (no price accepted)", cancelled: "Cancelled" }[request.status] || request.status);
}
export const toneOf = (request) =>
    request.status === "open" ? "#2563EB" : request.jobStatus === "delivered" ? "#16A34A" : request.status === "accepted" && request.jobStatus !== "cancelled" ? "#0891B2" : "#64748B";
