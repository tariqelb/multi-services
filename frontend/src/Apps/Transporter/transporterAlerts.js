// src/Apps/Transporter/transporterAlerts.js
// Transporter alerts on this device: a ring tone (two low notes, different
// from the taxi), a vibration and a system notification when the page is in
// the background. Settings kept on this device.

import { playTones } from "../../Components/Alerts/alertSound";

const KEY = "transporterAlertPrefs";

export function readAlertPrefs() {
    try {
        return { sound: true, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
        return { sound: true };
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
    request: { notes: [440, 587], urgentNotes: [440, 587, 440, 587], wave: "square", gap: 0.24 },
    info: { notes: [660, 880], urgentNotes: [660, 880, 660, 880], wave: "sine", gap: 0.2 },
};

/**
 * Ring tone. tone: "request" | "info". urgent (a new request): the tone
 * is repeated for about 4 seconds, like a phone ringing. Sound is unlocked
 * at the first tap in the app (Components/Alerts/alertSound.js).
 */
export function playAlertSound({ urgent = false, tone = "request" } = {}) {
    const sound = TONES[tone] || TONES.request;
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
