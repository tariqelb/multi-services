// backend/apps/transporter/utils/tripValidation.js
// Return trips: reading the forms, the route, the free space and the price
// (pure, tested).

import { LIMITS, LOAD_SIZES, TRANSPORT_SERVICES, TRIP_LIMITS, TRIP_PICKUP, TRIP_PRICE_MODES, TRIP_SPACE } from "./transportOptions.js";
import { sameArea } from "../../main/utils/places.js";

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
const yes = (value) => value === true || value === "true";
const pick = (values, allowed) => [...new Set((Array.isArray(values) ? values : []).filter((value) => allowed.includes(value)))];

/* --------------------------------------------------
   Route
-------------------------------------------------- */

/** from, stops..., to — without a city twice in a row or a stop equal to the ends. */
export function routeOf({ fromCity, toCity, stops = [] }) {
    const middle = (stops || []).filter((city) => city && !sameArea(city, fromCity) && !sameArea(city, toCity));
    const unique = middle.filter((city, index) => middle.findIndex((other) => sameArea(other, city)) === index);
    return [fromCity, ...unique, toCity].filter(Boolean);
}

/** Position of a city on the route (same metro area counts), or -1. */
export const routeIndex = (route = [], city = "") => (city ? route.findIndex((item) => sameArea(item, city)) : -1);

/**
 * Does the trip go from `from` to `to` (in that order)? Empty `from` / `to`:
 * any city on that side.
 */
export function routeMatches(route = [], from = "", to = "") {
    const a = from ? routeIndex(route, from) : 0;
    const b = to ? routeIndex(route, to) : route.length - 1;
    if (a < 0 || b < 0) return false;
    if (from && to) return a < b;
    if (from) return a < route.length - 1;
    if (to) return b > 0;
    return true;
}

/* --------------------------------------------------
   Space and price
-------------------------------------------------- */

const SPACE_SHARE = { quarter: 0.25, half: 0.5, threeQuarters: 0.75, full: 1 };

/** Free kg left (null when the trip gives no kg). */
export const kgLeft = (trip) => (trip.capacityKg ? Math.max(0, trip.capacityKg - (trip.bookedKg || 0)) : null);

/** Share of the free space already booked, 0..1 (for the bar). */
export function bookedShare(trip) {
    if (trip.capacityKg) return Math.min(1, (trip.bookedKg || 0) / trip.capacityKg);
    return trip.status === "full" ? 1 : 0;
}

export const spaceShare = (space) => SPACE_SHARE[space] ?? 0.5;

/** The "last call" price applies in the last hours before the date. */
export const lastCallOn = (trip, now = new Date()) =>
    Boolean(trip.price?.lastCall) && new Date(trip.departureAt).getTime() - now.getTime() <= TRIP_LIMITS.lastCallHours * 3600000;

/** Price per unit shown now (the last call one close to the date). */
export function currentAmount(trip, now = new Date()) {
    if (!trip.price || trip.price.mode === "agree") return null;
    return lastCallOn(trip, now) ? trip.price.lastCall : trip.price.amount ?? null;
}

/** Estimated price of a booking (null: to agree with the transporter). */
export function estimatePrice(trip, booking, now = new Date()) {
    const amount = currentAmount(trip, now);
    if (amount === null) return null;
    let price = null;
    if (trip.price.mode === "trip") price = amount;
    else if (trip.price.mode === "kg") price = booking.weightKg ? amount * booking.weightKg : null;
    else if (trip.price.mode === "item") price = booking.items ? amount * booking.items : null;
    if (price !== null && booking.door && trip.doorFee) price += trip.doorFee;
    return price === null ? null : Math.round(price);
}

/** Last moment the trip can be booked / is shown: its date + flexible days. */
export const tripEnd = (trip) => new Date(new Date(trip.departureAt).getTime() + (trip.flexibleDays || 0) * 86400000);

/** Status as people see it: open / full past their end are "done". */
export function tripStatus(trip, now = new Date()) {
    if (["open", "full"].includes(trip.status) && tripEnd(trip).getTime() + TRIP_LIMITS.doneAfterHours * 3600000 <= now.getTime()) return "done";
    return trip.status;
}

/** Can clients still book it? */
export const bookable = (trip, now = new Date()) => tripStatus(trip, now) === "open" && tripEnd(trip).getTime() + 12 * 3600000 > now.getTime();

/* --------------------------------------------------
   Trip form (transporter)
-------------------------------------------------- */

export function buildTrip(body = {}, now = new Date(), profile = null) {
    const errors = {};
    const fromCity = text(body.fromCity, 60);
    const toCity = text(body.toCity, 60);
    const stops = (Array.isArray(body.stops) ? body.stops : []).map((city) => text(city, 60)).filter(Boolean).slice(0, TRIP_LIMITS.maxStops);
    const departureAt = body.departureAt ? new Date(body.departureAt) : null;
    const flexibleDays = int(body.flexibleDays) ?? 0;
    const capacityKg = int(body.capacityKg);
    const volumeM3 = number(body.volumeM3);
    const price = body.price || {};
    const mode = TRIP_PRICE_MODES.includes(price.mode) ? price.mode : "agree";
    const amount = number(price.amount);
    const lastCall = number(price.lastCall);
    const doorFee = number(body.doorFee);
    const pickup = TRIP_PICKUP.includes(body.pickup) ? body.pickup : "depot";

    if (!fromCity) errors.fromCity = "Choose the city you leave from.";
    if (!toCity) errors.toCity = "Choose the city you go to.";
    if (fromCity && toCity && sameArea(fromCity, toCity)) errors.toCity = "Choose another city: a return trip goes from one city to another.";
    if (!departureAt || Number.isNaN(departureAt.getTime())) errors.departureAt = "Choose the date you leave.";
    else if (departureAt.getTime() < now.getTime() - 3600000) errors.departureAt = "Choose a date from today on.";
    else if (departureAt.getTime() > now.getTime() + TRIP_LIMITS.maxDaysAhead * 86400000) errors.departureAt = `Choose a date in the next ${TRIP_LIMITS.maxDaysAhead} days.`;
    if (flexibleDays < 0 || flexibleDays > TRIP_LIMITS.maxFlexibleDays) errors.flexibleDays = `Flexible: 0 to ${TRIP_LIMITS.maxFlexibleDays} days.`;
    const maxKg = profile?.vehicle?.capacityKg || LIMITS.maxCapacityKg;
    if (capacityKg !== null && (capacityKg < 1 || capacityKg > maxKg)) errors.capacityKg = `Free space: 1 to ${maxKg} kg.`;
    if (volumeM3 !== null && (volumeM3 <= 0 || volumeM3 > LIMITS.maxVolumeM3)) errors.volumeM3 = `Volume: up to ${LIMITS.maxVolumeM3} m³.`;
    if (mode !== "agree" && (amount === null || amount <= 0 || amount > LIMITS.maxPrice)) errors["price.amount"] = "Enter your price in MAD.";
    if (lastCall !== null && mode !== "agree" && amount !== null && (lastCall <= 0 || lastCall >= amount)) errors["price.lastCall"] = "The last call price must be lower than your price.";
    if (doorFee !== null && (doorFee < 0 || doorFee > LIMITS.maxPrice)) errors.doorFee = "Enter a valid price.";

    const data = {
        fromCity,
        toCity,
        stops: routeOf({ fromCity, toCity, stops }).slice(1, -1),
        departureAt,
        flexibleDays: Math.max(0, Math.min(flexibleDays, TRIP_LIMITS.maxFlexibleDays)),
        repeatWeekly: yes(body.repeatWeekly),
        capacityKg,
        volumeM3: volumeM3 === null ? null : Math.round(volumeM3 * 10) / 10,
        space: TRIP_SPACE.includes(body.space) ? body.space : "half",
        goods: pick(body.goods, TRANSPORT_SERVICES),
        refused: text(body.refused, 200),
        price: { mode, amount: mode === "agree" || amount === null ? null : Math.round(amount), lastCall: mode === "agree" || lastCall === null ? null : Math.round(lastCall) },
        pickup,
        doorFee: pickup === "depot" || doorFee === null ? null : Math.round(doorFee),
        note: text(body.note, 400),
    };
    data.route = routeOf(data);
    return { data, errors };
}

/* --------------------------------------------------
   Booking (client)
-------------------------------------------------- */

export function buildBooking(body = {}, trip = {}) {
    const errors = {};
    const route = trip.route?.length ? trip.route : routeOf(trip);
    const fromCity = text(body.fromCity, 60) || trip.fromCity || "";
    const toCity = text(body.toCity, 60) || trip.toCity || "";
    const category = TRANSPORT_SERVICES.includes(body.category) ? body.category : "";
    const description = text(body.description, 400);
    const weightKg = int(body.weightKg);
    const items = int(body.items);
    const door = yes(body.door) && trip.pickup !== "depot";

    if (!routeMatches(route, fromCity, toCity) || !fromCity || !toCity) errors.toCity = "Choose two cities of this trip, in the order it goes.";
    if (!category) errors.category = "Choose what you send.";
    else if ((trip.goods || []).length && !trip.goods.includes(category) && !trip.goods.includes("other")) errors.category = "This transporter does not take this kind of things on this trip.";
    if (description.length < 3) errors.description = "Say what you send (the items, how many).";
    if (weightKg !== null && (weightKg < 1 || weightKg > LIMITS.maxCapacityKg)) errors.weightKg = "Enter an approximate weight in kg.";
    const left = kgLeft(trip);
    if (weightKg !== null && left !== null && weightKg > left) errors.weightKg = `Only ${left} kg are left on this trip.`;
    if (trip.price?.mode === "kg" && weightKg === null) errors.weightKg = "Enter the weight: the price is per kg.";
    if (items !== null && (items < 1 || items > 500)) errors.items = "Enter the number of items.";
    if (trip.price?.mode === "item" && items === null) errors.items = "Enter the number of items: the price is per item.";
    if (!yes(body.legalConfirmed)) errors.legalConfirmed = "Confirm that what you send is legal.";

    return {
        data: {
            fromCity: route[routeIndex(route, fromCity)] || fromCity,
            toCity: route[routeIndex(route, toCity)] || toCity,
            pickupAddress: door ? text(body.pickupAddress, 160) : "",
            destinationAddress: door ? text(body.destinationAddress, 160) : "",
            door,
            category: category || "other",
            description,
            weightKg,
            items,
            loadSize: LOAD_SIZES.includes(body.loadSize) ? body.loadSize : "few",
            message: text(body.message, 400),
            legalConfirmed: true,
        },
        errors,
    };
}

/** Route alert: at least one city. */
export function buildTripAlert(body = {}) {
    const fromCity = text(body.fromCity, 60);
    const toCity = text(body.toCity, 60);
    const errors = {};
    if (!fromCity && !toCity) errors.fromCity = "Choose at least one city.";
    if (fromCity && toCity && sameArea(fromCity, toCity)) errors.toCity = "Choose two different cities.";
    return { data: { fromCity, toCity }, errors };
}

/** Does a route alert fit this trip? */
export const alertMatches = (alert, trip) => routeMatches(trip.route?.length ? trip.route : routeOf(trip), alert.fromCity, alert.toCity);

/**
 * Is an open request on this trip's way and dates? Its pickup then its
 * destination on the route, its date within ± (flexible + matchRequestsDays)
 * days, or "as soon as possible" when the trip leaves in the next days.
 */
export function requestFitsTrip(request, trip, now = new Date()) {
    if (request.kind !== "intercity") return false;
    if (!routeMatches(trip.route?.length ? trip.route : routeOf(trip), request.pickup?.city, request.destination?.city)) return false;
    const days = ((trip.flexibleDays || 0) + TRIP_LIMITS.matchRequestsDays) * 86400000;
    const start = new Date(trip.departureAt).getTime();
    const date = request.when === "scheduled" && request.scheduledAt ? new Date(request.scheduledAt).getTime() : now.getTime();
    if (request.when !== "scheduled" && start - now.getTime() > days) return false;
    if (Math.abs(date - start) > days && !request.flexibleDate) return false;
    if (request.flexibleDate && Math.abs(date - start) > days + 3 * 86400000) return false;
    if (request.weightKg && trip.capacityKg && request.weightKg > kgLeft(trip)) return false;
    if ((trip.goods || []).length && request.category && !trip.goods.includes(request.category) && !trip.goods.includes("other")) return false;
    return true;
}
