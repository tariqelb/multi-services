// src/theme/colorMode.js
//
// Appearance (Settings → Appearance): "light", "dark" or "system" (follows
// the phone / computer). Saved on this device. The resolved mode drives the
// MUI theme (DirectionProvider), the Tailwind "dark:" classes (class "dark"
// on <html>), the browser colors and, in the Android app, the status bar.

import { useCallback, useSyncExternalStore } from "react";

export const COLOR_MODES = ["system", "light", "dark"];
const KEY = "multiservices.colorMode";
const EVENT = "multiservices:colormode";
const media = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

export function getColorModeSetting() {
    try {
        const value = localStorage.getItem(KEY);
        return COLOR_MODES.includes(value) ? value : "system";
    } catch {
        return "system";
    }
}

export function setColorModeSetting(mode) {
    if (!COLOR_MODES.includes(mode)) return;
    try {
        localStorage.setItem(KEY, mode);
    } catch {
        // private mode: kept for this visit only
    }
    window.dispatchEvent(new Event(EVENT));
}

/** "light" or "dark", what the screen shows now. */
export const resolveColorMode = (setting = getColorModeSetting()) => (setting === "system" ? (media?.matches ? "dark" : "light") : setting);

/** Colors outside React: <html class="dark">, color-scheme, theme-color. */
export function applyDocumentColorMode(mode = resolveColorMode()) {
    if (typeof document === "undefined") return;
    const dark = mode === "dark";
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.style.colorScheme = dark ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#0B1120" : "#FFFFFF");
}

function subscribe(onChange) {
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);
    media?.addEventListener?.("change", onChange);
    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener("storage", onChange);
        media?.removeEventListener?.("change", onChange);
    };
}

const snapshot = () => `${getColorModeSetting()}|${resolveColorMode()}`;

/** { setting, mode, setSetting }: setting = system / light / dark, mode = light / dark. */
export function useColorMode() {
    const value = useSyncExternalStore(subscribe, snapshot, () => "system|light");
    const [setting, mode] = value.split("|");
    const setSetting = useCallback((next) => setColorModeSetting(next), []);
    return { setting, mode, setSetting };
}
