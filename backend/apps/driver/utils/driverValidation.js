// backend/apps/driver/utils/driverValidation.js
// Reading and checking the forms of the Driver service (pure, tested).

import { CANCEL_REASONS, CAR_COLORS, CONTACT_PREFERENCES, LANGUAGES, LIMITS, PARCEL_SIZES, RIDE_KINDS, SERVICE_AREAS } from "./driverOptions.js";
import { cleanPoint, distanceKm, sameArea, sameCity } from "./geo.js";

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const int = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.round(number) : null;
};

/** Lowercase, no accents: for the word search. */
export const normalize = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

/* --------------------------------------------------
   Driver profile
-------------------------------------------------- */

export function buildDriverProfile(body = {}) {
    const errors = {};
    const firstName = text(body.firstName, 50);
    const lastName = text(body.lastName, 50);
    const baseCity = text(body.baseCity, 60);
    const serviceArea = SERVICE_AREAS.includes(body.serviceArea) ? body.serviceArea : "";
    const car = body.car || {};
    const seats = int(car.seats);
    const year = car.year === "" || car.year == null ? null : int(car.year);
    const thisYear = new Date().getFullYear();

    if (!firstName) errors.firstName = "Enter your first name.";
    if (!baseCity) errors.baseCity = "Choose the city where you work.";
    if (!serviceArea) errors.serviceArea = "Choose where you drive: inside the city, to other cities, or both.";
    if (!text(car.make, 40)) errors["car.make"] = "Enter the make of your taxi.";
    if (seats === null || seats < 1 || seats > LIMITS.maxSeats) errors["car.seats"] = `Places for passengers: 1 to ${LIMITS.maxSeats}.`;
    if (year !== null && (year < 1970 || year > thisYear + 1)) errors["car.year"] = "Enter a valid year.";

    const intercityCities = serviceArea === "city"
        ? []
        : [...new Set((Array.isArray(body.intercityCities) ? body.intercityCities : []).map((city) => text(city, 60)).filter(Boolean))]
              .filter((city) => !sameCity(city, baseCity))
              .slice(0, LIMITS.maxIntercityCities);

    const data = {
        firstName,
        lastName,
        bio: text(body.bio, 600),
        languages: [...new Set((Array.isArray(body.languages) ? body.languages : []).filter((value) => LANGUAGES.includes(value)))],
        contactPreference: CONTACT_PREFERENCES.includes(body.contactPreference) ? body.contactPreference : "both",
        baseCity,
        serviceArea: serviceArea || "city",
        // Parcels sent by clients (on by default; false = no parcel request).
        acceptsParcels: body.acceptsParcels !== false && body.acceptsParcels !== "false",
        intercityCities,
        taxiNumber: text(body.taxiNumber, 20),
        car: {
            make: text(car.make, 40),
            model: text(car.model, 40),
            color: CAR_COLORS.includes(car.color) ? car.color : "",
            year,
            seats: seats ?? 4,
            plate: text(car.plate, 20).toUpperCase(),
            airConditioning: car.airConditioning === true || car.airConditioning === "true",
        },
        keepImages: (Array.isArray(body.keepImages) ? body.keepImages : []).map(String),
    };
    data.searchText = normalize([firstName, lastName, baseCity, ...intercityCities, data.car.make, data.car.model, data.taxiNumber, data.bio].join(" "));
    return { data, errors };
}

/* --------------------------------------------------
   Ride request
-------------------------------------------------- */

function readPlace(value, label, errors) {
    const place = {
        city: text(value?.city, 60),
        address: text(value?.address, 160),
    };
    const point = cleanPoint(value);
    if (!place.city) errors[`${label}.city`] = label === "pickup" ? "Choose the pickup city." : "Choose the destination city.";
    if (!place.address && !point) errors[`${label}.address`] = label === "pickup" ? "Enter the pickup place or use the map." : "Enter the destination or use the map.";
    return { ...place, lat: point?.lat ?? null, lng: point?.lng ?? null };
}

export function buildRideRequest(body = {}, now = new Date()) {
    const errors = {};
    const pickup = readPlace(body.pickup, "pickup", errors);
    const destination = readPlace(body.destination, "destination", errors);
    const when = body.when === "scheduled" ? "scheduled" : "now";
    const passengers = int(body.passengers) ?? 1;

    let scheduledAt = null;
    if (when === "scheduled") {
        scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
        const min = now.getTime() + LIMITS.minScheduleMinutes * 60000;
        const max = now.getTime() + LIMITS.maxScheduleDays * 86400000;
        if (!scheduledAt || Number.isNaN(scheduledAt.getTime())) errors.scheduledAt = "Choose the date and time of the ride.";
        else if (scheduledAt.getTime() < min) errors.scheduledAt = `Choose a time at least ${LIMITS.minScheduleMinutes} minutes from now, or ask for a taxi now.`;
        else if (scheduledAt.getTime() > max) errors.scheduledAt = `You can book up to ${LIMITS.maxScheduleDays} days ahead.`;
    }
    if (passengers < 1 || passengers > LIMITS.maxPassengers) errors.passengers = `Passengers: 1 to ${LIMITS.maxPassengers}.`;

    // A parcel: the driver must know where to collect it and who receives it.
    const service = body.service === "parcel" ? "parcel" : "ride";
    const parcel = service === "parcel" ? readParcel(body.parcel, errors) : null;
    if (parcel) {
        if (!pickup.address && pickup.lat == null) errors["pickup.address"] = "Say where the driver collects the parcel (address or pin on the map).";
        if (!destination.address && destination.lat == null) errors["destination.address"] = "Say where the parcel goes (address or pin on the map).";
    }

    // Inside the city (or its metro area: Agadir - Inezgane...) or to another city.
    const kind = pickup.city && destination.city && !sameArea(pickup.city, destination.city) ? "intercity" : "city";

    const data = {
        service,
        parcel,
        kind: RIDE_KINDS.includes(kind) ? kind : "city",
        pickup,
        destination,
        distanceKm: distanceKm(pickup.lat != null ? pickup : null, destination.lat != null ? destination : null),
        when,
        scheduledAt,
        passengers: parcel ? 1 : passengers,
        luggage: !parcel && (body.luggage === true || body.luggage === "true"),
        note: text(body.note, 300),
    };
    return { data, errors };
}

/** Phone number: digits, an optional "+", 9 to 15 digits. */
export const cleanPhone = (value) => {
    const phone = String(value ?? "").replace(/[\s.()-]/g, "");
    return /^\+?\d{9,15}$/.test(phone) ? phone : "";
};

/** The parcel of a "send a parcel" request. */
export function readParcel(value = {}, errors = {}) {
    const parcel = value && typeof value === "object" ? value : {};
    const data = {
        size: PARCEL_SIZES.includes(parcel.size) ? parcel.size : "small",
        description: text(parcel.description, 200),
        fragile: parcel.fragile === true || parcel.fragile === "true",
        pickupNote: text(parcel.pickupNote, 200),
        recipientName: text(parcel.recipientName, 80),
        recipientPhone: cleanPhone(parcel.recipientPhone),
    };
    if (data.description.length < 3) errors["parcel.description"] = "Say what you send (a bag, documents, a box...).";
    if (!data.recipientName) errors["parcel.recipientName"] = "Who receives the parcel?";
    if (!data.recipientPhone) errors["parcel.recipientPhone"] = "Enter the phone number of the person who receives it.";
    return data;
}

/** When a request stops waiting for offers. */
export function requestExpiry({ when, scheduledAt }, now = new Date()) {
    if (when === "scheduled" && scheduledAt) return new Date(new Date(scheduledAt).getTime() - LIMITS.scheduledCloseMinutes * 60000);
    return new Date(now.getTime() + LIMITS.nowExpiryMinutes * 60000);
}

/* --------------------------------------------------
   Offer, cancel, review, shared trip
-------------------------------------------------- */

export function buildOffer(body = {}) {
    const errors = {};
    const price = int(body.price);
    const eta = body.etaMinutes === "" || body.etaMinutes == null ? null : int(body.etaMinutes);
    if (price === null || price < 1 || price > LIMITS.maxPrice) errors.price = "Enter your price for the ride (MAD).";
    if (eta !== null && (eta < 0 || eta > LIMITS.maxEtaMinutes)) errors.etaMinutes = `Minutes to the pickup: 0 to ${LIMITS.maxEtaMinutes}.`;
    return { data: { price, etaMinutes: eta, message: text(body.message, 200) }, errors };
}

export const readCancelReason = (value) => (CANCEL_REASONS.includes(value) ? value : "other");

export function buildReview(body = {}) {
    const rating = int(body.rating);
    const errors = {};
    if (rating === null || rating < 1 || rating > 5) errors.rating = "Choose 1 to 5 stars.";
    return { data: { rating, comment: text(body.comment, 600) }, errors };
}

export function buildSharedTrip(body = {}, now = new Date()) {
    const errors = {};
    const fromCity = text(body.fromCity, 60);
    const toCity = text(body.toCity, 60);
    const departureAt = body.departureAt ? new Date(body.departureAt) : null;
    const places = int(body.places);
    const pricePerPerson = int(body.pricePerPerson);

    if (!fromCity) errors.fromCity = "Choose the departure city.";
    if (!toCity) errors.toCity = "Choose the destination city.";
    if (fromCity && toCity && sameCity(fromCity, toCity)) errors.toCity = "The destination must be another city.";
    if (!departureAt || Number.isNaN(departureAt.getTime())) errors.departureAt = "Choose the departure date and time.";
    else if (departureAt.getTime() < now.getTime() + 15 * 60000) errors.departureAt = "Choose a departure at least 15 minutes from now.";
    else if (departureAt.getTime() > now.getTime() + LIMITS.maxTripDays * 86400000) errors.departureAt = `You can post a trip up to ${LIMITS.maxTripDays} days ahead.`;
    if (places === null || places < 1 || places > LIMITS.maxSeats) errors.places = `Places: 1 to ${LIMITS.maxSeats}.`;
    if (pricePerPerson === null || pricePerPerson < 1 || pricePerPerson > LIMITS.maxPrice) errors.pricePerPerson = "Enter the price per person (MAD).";

    return {
        data: {
            fromCity,
            toCity,
            departureAt,
            places,
            pricePerPerson,
            meetingPoint: text(body.meetingPoint, 200),
            meetingLocation: cleanPoint(body.meetingLocation) || { lat: null, lng: null },
            luggage: body.luggage !== false && body.luggage !== "false",
            note: text(body.note, 300),
        },
        errors,
    };
}
