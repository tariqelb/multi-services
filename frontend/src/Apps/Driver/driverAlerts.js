// src/Apps/Driver/driverAlerts.js
// Alerts on this device: a short sound, a vibration and a system notification
// (when the page is in the background). Settings kept on this device.
// Parcel requests have their own ring tone (three rising notes), which can be
// turned off on its own.

import { playTones } from "../../Components/Alerts/alertSound";

const KEY = "driverAlertPrefs";

export function readAlertPrefs() {
    try {
        return { sound: true, parcelSound: true, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
        return { sound: true, parcelSound: true };
    }
}

export function saveAlertPrefs(prefs) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ ...readAlertPrefs(), ...prefs }));
    } catch {
        /* private mode: the default is kept */
    }
}

const TONES = {
    ride: { notes: [880, 1175], urgentNotes: [880, 1175, 880, 1175], wave: "sine", gap: 0.22 },
    parcel: { notes: [659, 784, 1047], urgentNotes: [659, 784, 1047, 784, 1047], wave: "triangle", gap: 0.18 },
};

/**
 * Ring tone. tone: "ride" | "parcel". urgent (a new request): the tone
 * is repeated for about 4 seconds, like a phone ringing. Sound is unlocked
 * at the first tap in the app (Components/Alerts/alertSound.js).
 */
export function playAlertSound({ urgent = false, tone = "ride" } = {}) {
    const sound = TONES[tone] || TONES.ride;
    return urgent ? playTones({ notes: sound.notes, wave: sound.wave, gap: sound.gap, repeat: 4 }) : playTones({ notes: sound.notes, wave: sound.wave, gap: sound.gap });
}

export const vibrate = (pattern = [200, 100, 200]) => {
    try {
        navigator.vibrate?.(pattern);
    } catch {
        /* not supported */
    }
};

export const systemNotificationsSupported = () => typeof window !== "undefined" && "Notification" in window;
export const systemPermission = () => (systemNotificationsSupported() ? Notification.permission : "unsupported");

export async function askSystemPermission() {
    if (!systemNotificationsSupported()) return "unsupported";
    try {
        return await Notification.requestPermission();
    } catch {
        return Notification.permission;
    }
}

/** System notification (outside the browser tab). Click: back to the app, on that page. */
export function showSystemNotification({ title, body, tag, onClick }) {
    if (systemPermission() !== "granted") return false;
    try {
        const notification = new Notification(title, { body, tag, renotify: true, icon: "/favicon.ico" });
        notification.onclick = () => {
            window.focus();
            onClick?.();
            notification.close();
        };
        return true;
    } catch {
        return false;
    }
}
