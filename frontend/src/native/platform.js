// src/native/platform.js
//
// The same React app runs on the website and inside the Android app
// (Capacitor). In the app, pages are served from https://localhost, so links
// meant for other people (share links, reported pages) use the website's
// address (VITE_SITE_URL, set in .env.android).

import { Capacitor } from "@capacitor/core";

/** True inside the Android (later iPhone) app. */
export const isNativeApp = () => Capacitor.isNativePlatform();

/** "android", "ios" or "web". */
export const nativePlatform = () => Capacitor.getPlatform();

/** Public address of the website (https://multi-services-frontend.vercel.app). */
export function siteUrl() {
    const configured = String(import.meta.env.VITE_SITE_URL || "").trim().replace(/\/+$/, "");
    if (configured) return configured;
    return typeof window === "undefined" ? "" : window.location.origin;
}
