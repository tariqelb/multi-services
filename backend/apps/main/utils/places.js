// backend/apps/main/utils/places.js
// Points, distances, cities and metro areas, shared by the services that move
// people or goods (Taxi driver, Transporter).

const toRad = (value) => (value * Math.PI) / 180;

/** A { lat, lng } inside Morocco (Western Sahara included), or null. */
export function cleanPoint(value) {
    const lat = Number(value?.lat);
    const lng = Number(value?.lng);
    if (value?.lat === null || value?.lat === undefined || value?.lng === null || value?.lng === undefined) return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < 20 || lat > 36 || lng < -18 || lng > -0.5) return null;
    return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}

/** Straight-line distance in km (Haversine), or null. */
export function distanceKm(a, b) {
    if (!a || !b || a.lat == null || b.lat == null) return null;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

/** Round a point to ~1 km so a driver's exact position is never shown. */
export const roughPoint = (point) => (point ? { lat: Math.round(point.lat * 100) / 100, lng: Math.round(point.lng * 100) / 100 } : null);

export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Exact city match, case and accents ignored by the collation of the queries. */
export const cityRegex = (city) => new RegExp(`^${escapeRegex(String(city || "").trim())}$`, "i");

export const sameCity = (a, b) =>
    String(a || "").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() ===
    String(b || "").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/* --------------------------------------------------
   Metro areas: towns that make one taxi area
   (a driver of Agadir also serves Inezgane, Aït Melloul...)
-------------------------------------------------- */

const fold = (value) =>
    String(value || "")
        .trim()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase();

// Names as in the city list of the app (frontend src/data/moroccanCities.js).
export const METRO_AREAS = [
    ["Agadir", "Inezgane", "Aït Melloul", "Dcheira El Jihadia", "Drargua", "Lqliaa"],
    ["Casablanca", "Mohammedia", "Ain Harrouda", "Bouskoura", "Dar Bouazza (Tamaris)", "Lahraouyine", "Bni Yakhlef"],
    ["Rabat", "Sale", "Temara", "Skhirat"],
    ["Tetouan", "Martil", "M'diq", "Fnideq"],
    ["Kenitra", "Mehdya", "Sidi Taibi"],
    ["Nador", "Beni Ansar"],
    ["Al Hoceima", "Imzouren"],
];

/** Every town of the area of a city (the city alone when it has no area). */
export function areaCities(city) {
    const key = fold(city);
    if (!key) return [];
    const area = METRO_AREAS.find((cities) => cities.some((item) => fold(item) === key));
    return area ? [...area] : [String(city).trim()];
}

/** Same town or same metro area. */
export const sameArea = (a, b) => areaCities(a).some((city) => fold(city) === fold(b));

/** MongoDB condition: a city field in the area of `city` (accents and case ignored). */
export function areaCondition(city) {
    return { $in: areaCities(city).flatMap((item) => [cityRegex(item), cityRegex(fold(item))]) };
}
