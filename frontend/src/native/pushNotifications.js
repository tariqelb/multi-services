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

const loadPlugin = () => import("@capacitor/push-notifications").then((module) => module.PushNotifications);

/** Permission state: "granted", "denied", "prompt"..., or "unavailable" on the website. */
export async function pushPermission() {
    if (!isNativeApp()) return "unavailable";
    const PushNotifications = await loadPlugin();
    const { receive } = await PushNotifications.checkPermissions();
    return receive;
}

/** Asks Android for permission if needed, then registers. True if allowed. */
export async function enablePush() {
    if (!isNativeApp()) return false;
    const PushNotifications = await loadPlugin();
    let { receive } = await PushNotifications.checkPermissions();
    if (receive === "prompt" || receive === "prompt-with-rationale") ({ receive } = await PushNotifications.requestPermissions());
    if (receive !== "granted") return false;
    await PushNotifications.register();
    return true;
}

export async function startPush(navigate) {
    navigateTo = navigate;
    if (!isNativeApp()) return;
    if (started) {
        // Signed in again (maybe another account) without restarting the app:
        // link this phone's token to the account now signed in.
        const token = savedToken();
        if (token) axiosInstance.post("/push/devices", { token, platform: nativePlatform() }).catch(() => {});
        return;
    }
    started = true;
    try {
        const PushNotifications = await loadPlugin();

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
            axiosInstance.post("/push/devices", { token: value, platform: nativePlatform() }).catch(() => {});
        });
        await PushNotifications.addListener("registrationError", (error) => console.warn("[Push] registration failed:", error?.error || error));

        // Tap on a notification: open its page.
        await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
            const link = notification?.data?.link;
            if (typeof link === "string" && link.startsWith("/") && !link.startsWith("//")) {
                if (navigateTo) navigateTo(link);
                else window.location.assign(link);
            }
        });

        await enablePush();
    } catch (error) {
        started = false;
        console.warn("[Push] not started:", error?.message || error);
    }
}

/** Logout: the backend forgets this phone for the user. */
export async function forgetPushDevice() {
    const token = savedToken();
    if (!isNativeApp() || !token) return;
    await axiosInstance.delete("/push/devices", { data: { token } }).catch(() => {});
}
