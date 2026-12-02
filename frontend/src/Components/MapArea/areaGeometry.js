// src/Components/MapArea/areaGeometry.js
// Search area on a map (shared by the vehicles and Daily worker maps):
//   { type: "polygon", points: [[lng, lat], ...] }        drawn by hand
//   { type: "circle", center: [lng, lat], radiusKm: 5 }    "Near me"
// Pure functions: no map, no React.

const EARTH_KM = 6371;
const rad = (value) => (value * Math.PI) / 180;

export function distanceKm([lng1, lat1], [lng2, lat2]) {
    const dLat = rad(lat2 - lat1);
    const dLng = rad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Ray casting: is [lng, lat] inside the polygon? */
export function insidePolygon([x, y], points = []) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

/** Point from a { lat, lng } object, or null. */
export const pointOf = (location) => {
    const lat = Number(location?.lat);
    const lng = Number(location?.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? [lng, lat] : null;
};

/** No area: everything is inside. No position: outside of any area. */
export function insideArea(location, area) {
    if (!area) return true;
    const point = pointOf(location);
    if (!point) return false;
    if (area.type === "circle") return distanceKm(point, area.center) <= area.radiusKm;
    if (area.type === "polygon") return area.points.length >= 3 && insidePolygon(point, area.points);
    return true;
}

/** Ring of a circle, to draw it (64 points). */
export function circleRing([lng, lat], radiusKm, steps = 64) {
    const ring = [];
    const dLat = (radiusKm / EARTH_KM) * (180 / Math.PI);
    const dLng = dLat / Math.cos(rad(lat));
    for (let i = 0; i <= steps; i += 1) {
        const angle = (i / steps) * 2 * Math.PI;
        ring.push([lng + dLng * Math.cos(angle), lat + dLat * Math.sin(angle)]);
    }
    return ring;
}

/** Closed ring of the area (GeoJSON order: [lng, lat]). */
export function areaRing(area) {
    if (!area) return null;
    if (area.type === "circle") return circleRing(area.center, area.radiusKm);
    if (area.type === "polygon" && area.points.length >= 3) return [...area.points, area.points[0]];
    return null;
}

/** [[minLng, minLat], [maxLng, maxLat]] of the area. */
export function areaBounds(area) {
    const ring = areaRing(area);
    if (!ring) return null;
    const lngs = ring.map((point) => point[0]);
    const lats = ring.map((point) => point[1]);
    return [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
    ];
}

/** Keep a hand-drawn line light: drop points closer than `minPx` on screen. */
export function simplifyStroke(points, project, minPx = 6) {
    const kept = [];
    let last = null;
    points.forEach((point) => {
        const pixel = project(point);
        if (!last || Math.hypot(pixel.x - last.x, pixel.y - last.y) >= minPx) {
            kept.push(point);
            last = pixel;
        }
    });
    return kept.slice(0, 300);
}

export const NEAR_ME_RADII = [2, 5, 10, 25];
