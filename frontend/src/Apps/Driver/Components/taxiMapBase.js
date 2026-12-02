// src/Apps/Driver/Components/taxiMapBase.js
// What the Taxi maps share (MapLibre + MapTiler): the style, the markers.

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

maplibregl.setWorkerUrl(workerUrl);

export { maplibregl };
export const MAPTILER_API_KEY = import.meta.env.VITE_MAPTILER_API_KEY;
const MAPTILER_MAP_ID = import.meta.env.VITE_MAPTILER_MAP_ID || "streets-v4";
export const STYLE_URL = `https://api.maptiler.com/maps/${MAPTILER_MAP_ID}/style.json?key=${MAPTILER_API_KEY}`;
export const MOROCCO = { lat: 31.79, lng: -7.09 };

export const hasPoint = (place) => place?.lat != null && place?.lng != null && Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng));

/** Round coloured dot (pickup green, destination red...). */
export function dotElement(color, label, size = 22) {
    const element = document.createElement("div");
    element.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,.35);`;
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}

/** Pin with a label under it, for a place you can drag. */
export function pinElement(color, label) {
    const element = document.createElement("div");
    element.style.cssText = "display:flex;flex-direction:column;align-items:center;cursor:grab;";
    element.innerHTML = `<svg width="38" height="48" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0C5.9 0 1 4.9 1 11c0 8.3 11 19 11 19s11-10.7 11-19C23 4.9 18.1 0 12 0z" fill="${color}" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="11" r="4.2" fill="#fff"/></svg>`;
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}

/** Taxi marker (yellow, the 🚕). */
export function taxiElement(label, size = 38) {
    const element = document.createElement("div");
    element.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:#FACC15;border:3px solid #111827;display:grid;place-items:center;font-size:${Math.round(size / 2)}px;box-shadow:0 4px 10px rgba(15,23,42,.35);cursor:pointer;`;
    element.textContent = "🚕";
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}
