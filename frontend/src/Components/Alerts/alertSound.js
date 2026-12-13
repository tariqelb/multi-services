// src/Components/Alerts/alertSound.js
//
// One sound player for the ring tones of every service (taxi, delivery man,
// transporter...). Browsers and the Android app's web view keep sound muted
// until the person touches the page: the player is created and unlocked at
// the first tap / key anywhere in the app (installAudioUnlock, in main.jsx),
// so a request that arrives later rings by itself.

let context = null;

function audioContext() {
    const AudioContext = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!AudioContext) return null;
    context = context || new AudioContext();
    return context;
}

/** True once sound can play without a tap. */
export const audioUnlocked = () => context?.state === "running";

function unlock() {
    const audio = audioContext();
    if (!audio) return;
    if (audio.state === "suspended") audio.resume().catch(() => {});
    // A silent sample: some phones only unlock once something played.
    try {
        const buffer = audio.createBuffer(1, 1, 22050);
        const source = audio.createBufferSource();
        source.buffer = buffer;
        source.connect(audio.destination);
        source.start(0);
    } catch {
        /* nothing to unlock */
    }
}

/** Unlocks sound at the first interaction (and again when the app comes back). */
export function installAudioUnlock() {
    if (typeof window === "undefined") return;
    const events = ["pointerdown", "touchstart", "keydown"];
    const handler = () => {
        unlock();
        if (audioUnlocked()) events.forEach((name) => window.removeEventListener(name, handler, true));
    };
    events.forEach((name) => window.addEventListener(name, handler, { capture: true, passive: true }));
    // Phones suspend sound when the app goes to the background.
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && context?.state === "suspended") {
            context.resume().catch(() => {});
            events.forEach((name) => window.addEventListener(name, handler, { capture: true, passive: true }));
        }
    });
}

/**
 * Plays a tone: notes (Hz), wave, gap between notes (s); repeated `repeat`
 * times with `pause` seconds between, so a new request really rings.
 */
export function playTones({ notes = [880, 1175], wave = "sine", gap = 0.2, repeat = 1, pause = 0.55, volume = 0.35 } = {}) {
    try {
        const audio = audioContext();
        if (!audio) return false;
        if (audio.state === "suspended") audio.resume().catch(() => {});
        const length = notes.length * gap + pause;
        for (let round = 0; round < repeat; round += 1) {
            notes.forEach((frequency, index) => {
                const start = audio.currentTime + 0.02 + round * length + index * gap;
                const oscillator = audio.createOscillator();
                const gain = audio.createGain();
                oscillator.type = wave;
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.15, gap - 0.02));
                oscillator.connect(gain).connect(audio.destination);
                oscillator.start(start);
                oscillator.stop(start + Math.max(0.16, gap));
            });
        }
        return audio.state === "running";
    } catch {
        return false;
    }
}
