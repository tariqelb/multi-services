// src/Apps/Driver/driverAlerts.js
// Alerts on this device: a short sound, a vibration and a system notification
// (when the page is in the background). Settings kept on this device.
// Parcel requests have their own ring tone (three rising notes), which can be
// turned off on its own.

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

let audio = null;

// Ring tones: notes (Hz) and the wave. "ride": a taxi "ding-ding"; "parcel": three rising notes.
const TONES = {
    ride: { notes: [880, 1175], urgentNotes: [880, 1175, 880, 1175], wave: "sine", gap: 0.22 },
    parcel: { notes: [659, 784, 1047], urgentNotes: [659, 784, 1047, 784, 1047], wave: "triangle", gap: 0.18 },
};

/** A short ring tone. Browsers allow it after the first click on the page. tone: "ride" | "parcel". */
export function playAlertSound({ urgent = false, tone = "ride" } = {}) {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audio = audio || new AudioContext();
        if (audio.state === "suspended") audio.resume().catch(() => {});
        const sound = TONES[tone] || TONES.ride;
        const notes = urgent ? sound.urgentNotes : sound.notes;
        notes.forEach((frequency, index) => {
            const start = audio.currentTime + index * sound.gap;
            const oscillator = audio.createOscillator();
            const gain = audio.createGain();
            oscillator.type = sound.wave;
            oscillator.frequency.value = frequency;
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
            oscillator.connect(gain).connect(audio.destination);
            oscillator.start(start);
            oscillator.stop(start + 0.21);
        });
    } catch {
        /* no sound on this device */
    }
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
