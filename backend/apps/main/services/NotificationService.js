import Notification from "../models/Notification.js";
import { pushToUser } from "./push/pushService.js";

export const createAndEmitNotification = async (
    io,
    { userId, type, title, message, link = "", data = {} }
) => {
    console.log("[Notification] Creating notification...");
    console.log("[Notification] Recipient:", String(userId));
    console.log("[Notification] Model collection:", Notification.collection.name);

    const notification = await Notification.create({
        userId,
        type,
        title,
        message,
        link,
        data,
    });

    console.log(
        "[Notification] Saved successfully:",
        String(notification._id)
    );

    const result = notification.toObject();

    io?.to(`user:${userId}`).emit("notification:new", result);

    // Also on the user's phones (Android app), even when the app is closed.
    pushToUser(userId, {
        title,
        body: message,
        link,
        data: { type: String(type || ""), notificationId: String(notification._id) },
    });

    return result;
};