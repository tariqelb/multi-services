// Price suggestion for a taxi ride, from the driver's own rates.
//
// The driver sets (Settings → My services → My prices):
//   perKm        price per km (MAD). Without it: no suggestion.
//   pickupFee    fixed amount added to every ride
//   minimum      a ride never costs less
//   nightPercent + % between 22:00 and 06:00 (Morocco time)
// The request distance is a straight line: roads are about 30 % longer.
// The suggestion is rounded to 5 MAD. The driver can always change it.
// Rides only (city and intercity): parcels and shared trips keep their prices.

export const ROAD_FACTOR = 1.3;
export const NIGHT_START_HOUR = 22;
export const NIGHT_END_HOUR = 6;
export const PRICING_LIMITS = { perKm: 100, pickupFee: 500, minimum: 2000, nightPercent: 200 };

const hourInMorocco = (date) => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Casablanca" }).format(date)) % 24;

export const isNight = (date) => {
    const hour = hourInMorocco(date);
    return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
};

const roundTo5 = (value) => Math.max(5, Math.round(value / 5) * 5);
const round1 = (value) => Math.round(value * 10) / 10;

/** What the driver saved, cleaned (null perKm = no suggestion). */
export function pricingView(profile) {
    const pricing = profile?.pricing || {};
    return {
        perKm: pricing.perKm ?? null,
        pickupFee: pricing.pickupFee || 0,
        minimum: pricing.minimum || 0,
        nightPercent: pricing.nightPercent || 0,
    };
}

/**
 * Reads { perKm, pickupFee, minimum, nightPercent } from a request body.
 * Returns { values } or { errors }. Empty perKm turns the suggestion off.
 */
export function readPricing(body = {}) {
    const values = {};
    const errors = {};
    for (const key of Object.keys(PRICING_LIMITS)) {
        if (!(key in body)) continue;
        const raw = body[key];
        if (raw === null || raw === "") {
            values[key] = key === "perKm" ? null : 0;
            continue;
        }
        const number = Number(raw);
        if (!Number.isFinite(number) || number < 0 || number > PRICING_LIMITS[key]) {
            errors[key] = `${key} must be between 0 and ${PRICING_LIMITS[key]}.`;
            continue;
        }
        values[key] = key === "perKm" ? (number > 0 ? round1(number) : null) : Math.round(number * 10) / 10;
    }
    return Object.keys(errors).length ? { errors } : { values };
}

/**
 * Suggested price of a ride for this driver, or null.
 * { amount, roadKm, perKm, pickupFee, nightPercent, minimumApplied }
 */
export function suggestRidePrice(pricing, request, now = new Date()) {
    const perKm = Number(pricing?.perKm);
    if (!perKm || perKm <= 0) return null;
    if ((request?.service || "ride") !== "ride") return null;
    const straightKm = Number(request?.distanceKm);
    if (!Number.isFinite(straightKm) || straightKm <= 0) return null;

    const roadKm = round1(straightKm * ROAD_FACTOR);
    const pickupFee = Number(pricing.pickupFee) || 0;
    const rideTime = request.when === "scheduled" && request.scheduledAt ? new Date(request.scheduledAt) : now;
    const nightPercent = isNight(rideTime) ? Number(pricing.nightPercent) || 0 : 0;

    const computed = (pickupFee + roadKm * perKm) * (1 + nightPercent / 100);
    const minimum = Number(pricing.minimum) || 0;
    const minimumApplied = computed < minimum;
    return {
        amount: roundTo5(minimumApplied ? minimum : computed),
        roadKm,
        perKm,
        pickupFee,
        nightPercent,
        minimumApplied,
    };
}
