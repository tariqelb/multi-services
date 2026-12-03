// backend/apps/transporter/utils/transportValidation.js
// Reading and checking the forms of the Transporter service (pure, tested).

import {
    CANCEL_REASONS,
    CONTACT_PREFERENCES,
    LIMITS,
    LOAD_SIZES,
    PRICE_UNITS,
    SERVICE_AREAS,
    TRANSPORT_EXTRAS,
    TRANSPORT_SERVICES,
    VEHICLE_FEATURES,
    VEHICLE_TYPES,
} from "./transportOptions.js";
import { cleanPoint, distanceKm, sameArea, sameCity } from "../../main/utils/places.js";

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

/** Lowercase, no accents: for the word search. */
export const normalize = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

/* --------------------------------------------------
   Transporter profile
-------------------------------------------------- */

export function buildTransporterProfile(body = {}) {
    const errors = {};
    const firstName = text(body.firstName, 50);
    const baseCity = text(body.baseCity, 60);
    const serviceArea = SERVICE_AREAS.includes(body.serviceArea) ? body.serviceArea : "";
    const vehicle = body.vehicle || {};
    const type = VEHICLE_TYPES.includes(vehicle.type) ? vehicle.type : "";
    const capacityKg = int(vehicle.capacityKg);
    const volumeM3 = number(vehicle.volumeM3);
    const year = int(vehicle.year);
    const thisYear = new Date().getFullYear();
    const services = pick(body.services, TRANSPORT_SERVICES);
    const extras = pick(body.extras, TRANSPORT_EXTRAS);
    const helpers = int(body.helpers) ?? 0;
    const price = body.price || {};
    const priceFrom = number(price.from);

    if (!firstName) errors.firstName = "Enter your first name.";
    if (!baseCity) errors.baseCity = "Choose the city where you work.";
    if (!serviceArea) errors.serviceArea = "Choose where you work: inside the city, to other cities, or both.";
    if (!type) errors["vehicle.type"] = "Choose the type of your vehicle.";
    if (capacityKg === null || capacityKg < 1 || capacityKg > LIMITS.maxCapacityKg) errors["vehicle.capacityKg"] = `How many kg your vehicle can carry (1 to ${LIMITS.maxCapacityKg}).`;
    if (volumeM3 !== null && (volumeM3 <= 0 || volumeM3 > LIMITS.maxVolumeM3)) errors["vehicle.volumeM3"] = `Volume: up to ${LIMITS.maxVolumeM3} m³.`;
    if (year !== null && (year < 1960 || year > thisYear + 1)) errors["vehicle.year"] = "Enter a valid year.";
    if (!services.length) errors.services = "Choose at least one thing you move.";
    if (helpers < 0 || helpers > LIMITS.maxHelpers) errors.helpers = `Helpers: 0 to ${LIMITS.maxHelpers}.`;
    if (priceFrom !== null && (priceFrom < 0 || priceFrom > LIMITS.maxPrice)) errors["price.from"] = "Enter a valid starting price.";

    const intercityCities =
        serviceArea === "city"
            ? []
            : [...new Set((Array.isArray(body.intercityCities) ? body.intercityCities : []).map((city) => text(city, 60)).filter(Boolean))]
                  .filter((city) => !sameCity(city, baseCity))
                  .slice(0, LIMITS.maxIntercityCities);

    const data = {
        firstName,
        lastName: text(body.lastName, 50),
        companyName: text(body.companyName, 80),
        bio: text(body.bio, 800),
        contactPreference: CONTACT_PREFERENCES.includes(body.contactPreference) ? body.contactPreference : "both",
        baseCity,
        serviceArea: serviceArea || "city",
        intercityCities,
        vehicle: {
            type: type || "van",
            make: text(vehicle.make, 40),
            model: text(vehicle.model, 40),
            year,
            capacityKg: capacityKg ?? 0,
            volumeM3: volumeM3 === null ? null : Math.round(volumeM3 * 10) / 10,
            features: pick(vehicle.features, VEHICLE_FEATURES),
            plate: text(vehicle.plate, 20),
        },
        services,
        // Helpers: the extra "helpers" goes with their number.
        extras: helpers > 0 ? [...new Set([...extras, "helpers"])] : extras.filter((extra) => extra !== "helpers"),
        helpers: Math.max(0, Math.min(helpers, LIMITS.maxHelpers)),
        price: { from: priceFrom === null ? null : Math.round(priceFrom), unit: PRICE_UNITS.includes(price.unit) ? price.unit : "trip" },
        keepImages: (Array.isArray(body.keepImages) ? body.keepImages : []).map((name) => text(name, 200)).filter(Boolean),
    };
    data.searchText = normalize(
        [data.firstName, data.lastName, data.companyName, data.baseCity, ...data.intercityCities, data.vehicle.make, data.vehicle.model, data.bio].filter(Boolean).join(" ")
    );
    return { data, errors };
}

/* --------------------------------------------------
   Transport request (client)
-------------------------------------------------- */

function readPlace(value = {}, name, errors) {
    const place = value && typeof value === "object" ? value : {};
    const point = cleanPoint(place);
    const floor = int(place.floor);
    const data = {
        city: text(place.city, 60),
        address: text(place.address, 160),
        lat: point?.lat ?? null,
        lng: point?.lng ?? null,
        floor: floor === null ? 0 : Math.max(-3, Math.min(floor, LIMITS.maxFloors)),
        elevator: yes(place.elevator),
    };
    if (!data.city) errors[`${name}.city`] = "Choose the city.";
    if (!data.address && data.lat === null) errors[`${name}.address`] = "Say where exactly (address, neighbourhood or a pin on the map).";
    return data;
}

/** When a request stops waiting for offers. */
export function requestExpiry({ when, scheduledAt }, now = new Date()) {
    if (when === "scheduled" && scheduledAt) return new Date(new Date(scheduledAt).getTime() - LIMITS.scheduledCloseMinutes * 60000);
    return new Date(now.getTime() + LIMITS.nowOpenHours * 3600000);
}

export function buildTransportRequest(body = {}, now = new Date()) {
    const errors = {};
    const pickup = readPlace(body.pickup, "pickup", errors);
    const destination = readPlace(body.destination, "destination", errors);
    const category = TRANSPORT_SERVICES.includes(body.category) ? body.category : "";
    const description = text(body.description, 600);
    const when = body.when === "scheduled" ? "scheduled" : "now";
    const scheduledAt = when === "scheduled" && body.scheduledAt ? new Date(body.scheduledAt) : null;
    const weightKg = int(body.weightKg);
    const helpersNeeded = int(body.helpersNeeded) ?? 0;
    const budget = number(body.budget);

    if (!category) errors.category = "Choose what you move.";
    if (description.length < 5) errors.description = "Describe what to move (the items, how many, how big).";
    if (when === "scheduled") {
        if (!scheduledAt || Number.isNaN(scheduledAt.getTime())) errors.scheduledAt = "Choose the date and time.";
        else if (scheduledAt.getTime() < now.getTime() + (LIMITS.scheduledCloseMinutes + 30) * 60000) errors.scheduledAt = "Choose a time at least one and a half hours from now, or choose “As soon as possible”.";
        else if (scheduledAt.getTime() > now.getTime() + LIMITS.maxDaysAhead * 86400000) errors.scheduledAt = `Choose a date in the next ${LIMITS.maxDaysAhead} days.`;
    }
    if (weightKg !== null && (weightKg < 1 || weightKg > LIMITS.maxCapacityKg)) errors.weightKg = "Enter an approximate weight in kg.";
    if (helpersNeeded < 0 || helpersNeeded > LIMITS.maxHelpers) errors.helpersNeeded = `Helpers: 0 to ${LIMITS.maxHelpers}.`;
    if (budget !== null && (budget < 1 || budget > LIMITS.maxPrice)) errors.budget = "Enter a valid budget, or leave it empty.";

    const kind = pickup.city && destination.city && !sameArea(pickup.city, destination.city) ? "intercity" : "city";
    const data = {
        pickup,
        destination,
        kind,
        distanceKm: distanceKm(pickup, destination),
        when,
        scheduledAt: when === "scheduled" ? scheduledAt : null,
        flexibleDate: yes(body.flexibleDate),
        category: category || "other",
        description,
        weightKg,
        loadSize: LOAD_SIZES.includes(body.loadSize) ? body.loadSize : "small",
        helpersNeeded: Math.max(0, Math.min(helpersNeeded, LIMITS.maxHelpers)),
        extras: pick(body.extras, TRANSPORT_EXTRAS.filter((extra) => extra !== "helpers")),
        vehicleType: VEHICLE_TYPES.includes(body.vehicleType) ? body.vehicleType : "",
        budget: budget === null ? null : Math.round(budget),
        note: text(body.note, 400),
    };
    data.expiresAt = requestExpiry(data, now);
    return { data, errors };
}

/* --------------------------------------------------
   Offer (transporter)
-------------------------------------------------- */

export function buildOffer(body = {}, request = {}, now = new Date()) {
    const errors = {};
    const price = number(body.price);
    const helpers = int(body.helpers) ?? 0;
    const availableAt = body.availableAt ? new Date(body.availableAt) : null;
    if (price === null || price < 1 || price > LIMITS.maxPrice) errors.price = "Enter your price in MAD.";
    if (helpers < 0 || helpers > LIMITS.maxHelpers) errors.helpers = `Helpers: 0 to ${LIMITS.maxHelpers}.`;
    if (availableAt && Number.isNaN(availableAt.getTime())) errors.availableAt = "Choose a valid date.";
    else if (availableAt && availableAt.getTime() < now.getTime() - 3600000) errors.availableAt = "Choose a date from now on.";
    return {
        data: {
            price: price === null ? null : Math.round(price),
            helpers: Math.max(0, Math.min(helpers, LIMITS.maxHelpers)),
            // A booked move: the transporter comes at the booked time unless he proposes another.
            availableAt: availableAt || (request.when === "scheduled" ? request.scheduledAt : null),
            message: text(body.message, 300),
        },
        errors,
    };
}

export const cancelReason = (value) => (CANCEL_REASONS.includes(value) ? value : "other");
