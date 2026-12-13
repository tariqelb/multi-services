// backend/apps/main/services/push/pushService.js
//
// Push notifications to a user's phones. Called for every in-app
// notification (NotificationService.createAndEmitNotification), so taxi
// requests, confirmed orders, alerts, messages... also reach the phone when
// the app is closed. The user can turn them off (notificationPreferences.push).

import PushDevice from "../../models/PushDevice.js";
import User from "../../models/User.js";
import { isPushConfigured, notificationLogoUrl, sendToToken } from "./fcm.js";

/** Saves (or moves to this user) the phone's token. */
export async function registerDevice(userId, token, platform = "android") {
    await PushDevice.findOneAndUpdate({ token }, { $set: { userId, platform, lastSeenAt: new Date() } }, { upsert: true, setDefaultsOnInsert: true });
}

export const forgetDevice = (token) => PushDevice.deleteOne({ token });

/** Sends to every phone of the user. Never throws; returns the number sent. */
export async function pushToUser(userId, payload) {
    try {
        if (!userId || !isPushConfigured()) return 0;
        const [user, devices] = await Promise.all([
            User.findById(userId).select("accountStatus notificationPreferences").lean(),
            PushDevice.find({ userId }).select("token").lean(),
        ]);
        if (!devices.length || !user || user.accountStatus === "suspended" || user.notificationPreferences?.push?.enabled === false) return 0;

        const message = { image: notificationLogoUrl(), ...payload };
        const results = await Promise.all(devices.map((device) => sendToToken(device.token, message).catch((error) => ({ ok: false, error }))));
        const stale = devices.filter((device, index) => results[index]?.invalidToken).map((device) => device.token);
        if (stale.length) await PushDevice.deleteMany({ token: { $in: stale } });
        return results.filter((result) => result?.ok).length;
    } catch (error) {
        console.error("[Push] not sent:", error.message);
        return 0;
    }
}
