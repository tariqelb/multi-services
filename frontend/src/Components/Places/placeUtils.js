// src/Components/Places/placeUtils.js
// Small helpers of the place fields and maps.

export const langOf = (i18n) => {
    const code = String(i18n?.resolvedLanguage || i18n?.language || "en").slice(0, 2);
    return ["fr", "ar"].includes(code) ? code : "en";
};

/** The browser position { lat, lng }, or null (refused, unavailable). */
export function currentPosition({ timeout = 10000 } = {}) {
    return new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout, maximumAge: 60000 }
        );
    });
}
