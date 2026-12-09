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

/* --------------------------------------------------
   Return trips (free space between cities)
-------------------------------------------------- */

export const TRIP_PRICE_MODES = [
    { value: "trip", label: "For the whole free space" },
    { value: "kg", label: "Per kg" },
    { value: "item", label: "Per item" },
    { value: "agree", label: "To agree together" },
];
export const TRIP_SPACE = [
    { value: "quarter", label: "A quarter of the vehicle" },
    { value: "half", label: "Half of the vehicle" },
    { value: "threeQuarters", label: "Three quarters" },
    { value: "full", label: "The whole vehicle" },
];
export const TRIP_PICKUP = [
    { value: "depot", label: "Hand them at my place / depot" },
    { value: "door", label: "Door to door" },
    { value: "both", label: "Both (door to door costs extra)" },
];
const TRIP_STATUS_LABELS = { open: "Space available", full: "Full", done: "Done", cancelled: "Cancelled", hidden: "Hidden by the team" };
export const TRIP_STATUS_COLORS = { open: "#16A34A", full: "#D97706", done: "#64748B", cancelled: "#DC2626", hidden: "#64748B" };
const BOOKING_LABELS = { pending: "Waiting for the transporter", accepted: "Accepted", refused: "Refused", cancelled: "Cancelled", expired: "No answer in time" };
export const BOOKING_COLORS = { pending: "#2563EB", accepted: "#16A34A", refused: "#DC2626", cancelled: "#64748B", expired: "#64748B" };

export const tripPriceModeLabel = (t, value) => t(`transporterApp.trips.priceModes.${value}`, labelOf(TRIP_PRICE_MODES, value));
export const spaceLabel = (t, value) => t(`transporterApp.trips.spaces.${value}`, labelOf(TRIP_SPACE, value));
export const pickupLabel = (t, value) => t(`transporterApp.trips.pickups.${value}`, labelOf(TRIP_PICKUP, value));
export const tripStatusLabel = (t, value) => t(`transporterApp.trips.status.${value}`, TRIP_STATUS_LABELS[value] || value);
export const bookingStatusLabel = (t, value) => t(`transporterApp.trips.bookingStatus.${value}`, BOOKING_LABELS[value] || value);

/** "1.5 MAD / kg", "900 MAD for the space", "To agree". */
export function tripPriceText(t, price = {}, lang) {
    const amount = price.current ?? price.amount;
    if (!price.mode || price.mode === "agree" || amount == null) return t("transporterApp.trips.priceAgree", "Price to agree");
    const value = money(t, amount, lang);
    if (price.mode === "kg") return t("transporterApp.trips.perKg", "{{value}} / kg", { value });
    if (price.mode === "item") return t("transporterApp.trips.perItem", "{{value}} / item", { value });
    return t("transporterApp.trips.forSpace", "{{value}} for the space", { value });
}

export function formatDay(value, lang) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(locale(lang), { weekday: "short", day: "numeric", month: "short" }).format(new Date(value));
    } catch {
        return "";
    }
}

/** "Sun 15 Dec (± 1 day)". */
export const tripDateText = (t, trip, lang) =>
    trip.flexibleDays ? `${formatDay(trip.departureAt, lang)} ${t("transporterApp.trips.flexShort", "(± {{count}} d)", { count: trip.flexibleDays })}` : formatDay(trip.departureAt, lang);

/** Free space: "800 kg left", or "Half of the vehicle". */
export const spaceText = (t, trip, lang) =>
    trip.capacityKg ? t("transporterApp.trips.kgLeft", "{{value}} left", { value: kg(t, trip.kgLeft ?? trip.capacityKg, lang) }) : spaceLabel(t, trip.space);

export const routeCities = (trip) => (trip.route?.length ? trip.route : [trip.fromCity, ...(trip.stops || []), trip.toCity]).filter(Boolean);

/** Value for a datetime-local input. */
export const localInput = (value) => {
    const date = new Date(value);
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Same estimate as the server (tripValidation.estimatePrice). */
export function estimateTripPrice(trip, booking) {
    const amount = trip.price?.current;
    if (!trip.price || trip.price.mode === "agree" || amount == null) return null;
    let price = null;
    if (trip.price.mode === "trip") price = amount;
    else if (trip.price.mode === "kg") price = Number(booking.weightKg) > 0 ? amount * Number(booking.weightKg) : null;
    else if (trip.price.mode === "item") price = Number(booking.items) > 0 ? amount * Number(booking.items) : null;
    if (price !== null && booking.door && trip.doorFee) price += trip.doorFee;
    return price === null ? null : Math.round(price);
}
