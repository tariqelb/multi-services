// Price suggestion for a delivery, from the delivery man's own prices.
//
// His prices (delivery profile, public on his card):
//   from          starting price (MAD), required to get a suggestion
//   perKm         price per km of road
//   night         extra between 22:00 and 06:00 (Morocco time; the delivery time counts)
//   urgent        extra when the client asks for an urgent delivery
//   medium/large  extra for a medium / large load
//   buyForMe      extra when he buys for the client
//   waitAndReturn extra when he waits and comes back
// The request distance is a straight line: roads are about 30 % longer.
// Rounded to 5 MAD. The same amount is the estimate the client sees on a
// delivery man's page, and the price that pre-fills the delivery man's offer.

export const ROAD_FACTOR = 1.3;
export const PRICE_KEYS = ["from", "perKm", "night", "urgent", "medium", "large", "buyForMe", "waitAndReturn"];

const hourInMorocco = (date) => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Casablanca" }).format(date)) % 24;
export const isNight = (date) => {
    const hour = hourInMorocco(date);
    return hour >= 22 || hour < 6;
};

const round1 = (value) => Math.round(value * 10) / 10;
const amountOf = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0);

/**
 * { amount, roadKm, from, perKm, extras: [{ key, amount }] } or null.
 * `request`: { distanceKm, urgent, when, scheduledAt, loadSize, errand: { buy }, extras: [...], now, night? }
 */
export function suggestDeliveryPrice(price, request = {}) {
    if (price?.from == null || !Number.isFinite(Number(price.from))) return null;
    const from = Number(price.from);
    const perKm = amountOf(price.perKm);
    const straightKm = Number(request.distanceKm);
    const roadKm = Number.isFinite(straightKm) && straightKm > 0 ? round1(straightKm * ROAD_FACTOR) : 0;

    const now = request.now ? new Date(request.now) : new Date();
    const time = request.when === "scheduled" && request.scheduledAt ? new Date(request.scheduledAt) : now;
    const night = typeof request.night === "boolean" ? request.night : isNight(time);

    const extras = [];
    const add = (key, on) => on && amountOf(price[key]) && extras.push({ key, amount: amountOf(price[key]) });
    add("urgent", Boolean(request.urgent));
    add("night", night);
    add("medium", request.loadSize === "medium");
    add("large", request.loadSize === "large");
    add("buyForMe", Boolean(request.errand?.buy) || (request.extras || []).includes("buyForMe"));
    add("waitAndReturn", (request.extras || []).includes("waitAndReturn"));

    const total = from + roadKm * perKm + extras.reduce((sum, extra) => sum + extra.amount, 0);
    return {
        amount: Math.max(5, Math.round(total / 5) * 5),
        roadKm,
        from,
        perKm,
        extras,
    };
}
