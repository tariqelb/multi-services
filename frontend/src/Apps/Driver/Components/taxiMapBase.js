// src/Apps/Driver/Components/taxiMapBase.js
// The shared map base (src/Components/Places/mapBase.js) + the taxi marker.

export * from "../../../Components/Places/mapBase";

/** Taxi marker (yellow, the 🚕). */
export function taxiElement(label, size = 38) {
    const element = document.createElement("div");
    element.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:#FACC15;border:3px solid #111827;display:grid;place-items:center;font-size:${Math.round(size / 2)}px;box-shadow:0 4px 10px rgba(15,23,42,.35);cursor:pointer;`;
    element.textContent = "🚕";
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}
