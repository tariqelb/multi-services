// src/Apps/Delivery/courierAlerts.js
// Courier alerts on this device: a ring tone (two low notes, different
// from the taxi), a vibration and a system notification when the page is in
// the background. Settings kept on this device.

const KEY = "courierAlertPrefs";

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

let audio = null;

// Ring tones: notes (Hz) and the wave. "request": a quick bike-bell "ding ding" (not the taxi's, not the truck's).
const TONES = {
    request: { notes: [988, 988], urgentNotes: [988, 988, 1319, 988], wave: "triangle", gap: 0.16 },
    info: { notes: [660, 880], urgentNotes: [660, 880, 660, 880], wave: "sine", gap: 0.2 },
};

/** A short ring tone. Browsers allow it after the first click on the page. tone: "request" | "info". */
export function playAlertSound({ urgent = false, tone = "request" } = {}) {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        audio = audio || new AudioContext();
        if (audio.state === "suspended") audio.resume().catch(() => {});
        const sound = TONES[tone] || TONES.request;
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
