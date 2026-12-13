// backend/apps/main/controllers/pushController.js
//
// POST   /api/push/devices { token, platform }  — the app gives its push token (signed in)
// DELETE /api/push/devices { token }            — logout: this phone stops receiving pushes
// GET/PUT /api/push/preferences { enabled }      — Settings: phone notifications on / off

import { PUSH_PLATFORMS } from "../models/PushDevice.js";
import User from "../models/User.js";
import { forgetDevice, registerDevice } from "../services/push/pushService.js";

const cleanToken = (value) => {
    const token = String(value || "").trim();
    return token.length >= 20 && token.length <= 4096 ? token : "";
};

export async function registerPushDevice(req, res) {
    const token = cleanToken(req.body?.token);
    if (!token) return res.status(400).json({ success: false, message: "Invalid token" });
    const platform = PUSH_PLATFORMS.includes(req.body?.platform) ? req.body.platform : "android";
    try {
        await registerDevice(req.user.userId, token, platform);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
}

export async function forgetPushDevice(req, res) {
    const token = cleanToken(req.body?.token);
    if (!token) return res.status(400).json({ success: false, message: "Invalid token" });
    try {
        await forgetDevice(token);
        return res.json({ success: true });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
}

// GET /api/push/preferences — { enabled } (signed in)
export async function getPushPreferences(req, res) {
    try {
        const user = await User.findById(req.user.userId).select("notificationPreferences").lean();
        return res.json({ success: true, enabled: user?.notificationPreferences?.push?.enabled !== false });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
}

// PUT /api/push/preferences { enabled } — turns the phone notifications on or off
export async function updatePushPreferences(req, res) {
    if (typeof req.body?.enabled !== "boolean") return res.status(400).json({ success: false, message: "enabled must be true or false" });
    try {
        await User.updateOne({ _id: req.user.userId }, { $set: { "notificationPreferences.push.enabled": req.body.enabled } });
        return res.json({ success: true, enabled: req.body.enabled });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
}
