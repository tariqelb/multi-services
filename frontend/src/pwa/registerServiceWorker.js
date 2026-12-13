// src/pwa/registerServiceWorker.js
//
// Installable app: registers public/sw.js (offline page, fast start) in the
// built site only; development keeps working without any cache.

import { isNativeApp } from "../native/platform";

export function registerServiceWorker() {
    // The Android app has its files on the phone already: no service worker.
    if (isNativeApp()) return;
    if (!import.meta.env.PROD || typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    window.addEventListener("load", () => {
        navigator.serviceWorker
            .register("/sw.js", { scope: "/" })
            .then((registration) => {
                // Look for a new version when the app comes back to the screen.
                document.addEventListener("visibilitychange", () => {
                    if (document.visibilityState === "visible") registration.update().catch(() => {});
                });
            })
            .catch((error) => console.warn("Service worker not registered:", error.message));
    });
}
