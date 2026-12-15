// Same formula as the server (backend apps/driver/services/ridePricing.js),
// for the example shown while the driver types his prices.
export const ROAD_FACTOR = 1.3;

/** Price of a ride of `roadKm` km of road, rounded to 5 MAD (null without a price per km). */
export function examplePrice({ perKm, pickupFee, minimum, nightPercent }, roadKm, night = false) {
    const km = Number(perKm);
    if (!km || km <= 0) return null;
    const computed = ((Number(pickupFee) || 0) + roadKm * km) * (1 + (night ? Number(nightPercent) || 0 : 0) / 100);
    return Math.max(5, Math.round(Math.max(computed, Number(minimum) || 0) / 5) * 5);
}
