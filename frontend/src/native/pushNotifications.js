// src/native/pushNotifications.js
//
// Android app: push notifications (Firebase Cloud Messaging).
// - startPush(navigate): after login, asks permission (Android 13+), gets
//   the phone's token and gives it to the backend (POST /api/push/devices).
//   Tapping a notification opens its page (data.link).
// - forgetPushDevice(): at logout, this phone stops receiving the user's pushes.
// Nothing happens on the website.

import axiosInstance from "../api/axiosInstance";
import { isNativeApp, nativePlatform } from "./platform";

const TOKEN_KEY = "multiservices.pushToken";
let started = false;
let navigateTo = null;

const savedToken = () => {
    try {
        return localStorage.getItem(TOKEN_KEY) || "";
    } catch {
        return "";
    }
};

// Important: never resolve a promise with the Capacitor plugin itself. The plugin
// answers to any property, including "then", so `await` waits for ever (this is
// why the settings card spun for ever and the phone was never registered).
// We always get it out of the module object, inside the same async function.
const withPlugin = async (action) => {
    const module = await import("@capacitor/push-notifications");
    return action(module.PushNotifications);
};

// Gives up after `ms` instead of waiting for ever.
const withTimeout = (promise, ms, label) =>
    Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`${label}: no answer after ${ms / 1000}s`)), ms))]);

let lastError = "";
/** Last push problem on this phone (shown in Settings). */
export const pushLastError = () => lastError;

const sendToken = (token) =>
    axiosInstance
        .post("/push/devices", { token, platform: nativePlatform() })
        .then(() => {
            lastError = "";
        })
        .catch((error) => {
            lastError = `Saving this phone failed: ${error.response?.status || ""} ${error.response?.data?.message || error.message}`.trim();
            console.warn("[Push]", lastError);
        });

/** Permission state: "granted", "denied", "prompt"..., or "unavailable" on the website. */
export async function pushPermission() {
    if (!isNativeApp()) return "unavailable";
    try {
        return await withTimeout(withPlugin(async (PushNotifications) => (await PushNotifications.checkPermissions()).receive), 8000, "Permission check");
    } catch (error) {
        lastError = error.message;
        return "unavailable";
    }
}

/** Asks Android for permission if needed, then registers. True if allowed. */
export async function enablePush() {
    if (!isNativeApp()) return false;
    return withPlugin(async (PushNotifications) => {
        let { receive } = await PushNotifications.checkPermissions();
        if (receive === "prompt" || receive === "prompt-with-rationale") ({ receive } = await PushNotifications.requestPermissions());
        if (receive !== "granted") return false;
        await PushNotifications.register(); // the "registration" listener then sends the token
        return true;
    });
}

export async function startPush(navigate) {
    navigateTo = navigate;
    if (!isNativeApp()) return;
    if (started) {
        // Signed in again (maybe another account) without restarting the app:
        // link this phone's token to the account now signed in.
        const token = savedToken();
        if (token) sendToken(token);
        return;
    }
    started = true;
    try {
        await withPlugin(async (PushNotifications) => {

        // Android 8+: the channel the backend sends to ("default"), with sound.
        await PushNotifications.createChannel({ id: "default", name: "MultiServices", description: "Orders, alerts and messages", importance: 4, visibility: 1, vibration: true }).catch(() => {});
        // New taxi / delivery / transport requests: rings with the app's ring tone (res/raw/ride_request.wav).
        await PushNotifications.createChannel({ id: "requests", name: "New requests", description: "Taxi, delivery and transport requests (ring tone)", importance: 5, visibility: 1, vibration: true, sound: "ride_request.wav", lights: true, lightColor: "#2563EB" }).catch(() => {});

        await PushNotifications.addListener("registration", ({ value }) => {
            try {
                localStorage.setItem(TOKEN_KEY, value);
            } catch {
                // storage blocked: the token is sent anyway
            }
            sendToken(value);
        });
        await PushNotifications.addListener("registrationError", (error) => {
            lastError = `Firebase registration failed: ${error?.error || error}`;
            console.warn("[Push]", lastError);
        });

        // Tap on a notification: open its page.
        await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
            const link = notification?.data?.link;
            if (typeof link === "string" && link.startsWith("/") && !link.startsWith("//")) {
                if (navigateTo) navigateTo(link);
                else window.location.assign(link);
            }
        });
        });

        await enablePush();
        // Already registered before: send the saved token again at every start,
        // so a missed save is repaired by itself.
        const token = savedToken();
        if (token) sendToken(token);
    } catch (error) {
        started = false;
        lastError = `Push not started: ${error?.message || error}`;
        console.warn("[Push]", lastError);
    }
}

/** Logout: the backend forgets this phone for the user. */
export async function forgetPushDevice() {
    const token = savedToken();
    if (!isNativeApp() || !token) return;
    await axiosInstance.delete("/push/devices", { data: { token } }).catch(() => {});
}
