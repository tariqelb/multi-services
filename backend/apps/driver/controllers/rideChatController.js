// backend/apps/driver/controllers/rideChatController.js
//
// Chat about a ride request (a taxi ride, a booking for later, a parcel):
// the client and each driver talk in their own thread, before the client
// chooses (price, time, where to wait, the parcel) and during the ride.
//
//   GET  /api/driver/requests/:id/chat                  client: the threads (one per driver), unread counts
//   GET  /api/driver/requests/:id/chat?driverId=        client: one thread / driver: his thread (marks as read)
//   POST /api/driver/requests/:id/chat                  { text, driverId (client) }
//
// Who may write:
//   - a driver who can answer the request while it is open, or the chosen driver;
//   - the client, to a driver who sent a price or already wrote, or to the chosen driver.
// The chat closes when the request is cancelled or expired, and a day after the ride.

import mongoose from "mongoose";

import DriverProfile from "../models/DriverProfile.js";
import RideMessage from "../models/RideMessage.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import User from "../../main/models/User.js";
import { isPublisherSuspended } from "../../main/services/accountStatus.js";
import { LIMITS } from "../utils/driverOptions.js";
import { isId, sameUser } from "./driverProfileController.js";
import { driverCanAnswer, effectiveStatus } from "./rideController.js";
import { notifyRideMessage } from "../services/rideNotifier.js";

const notFound = (res) => res.status(404).json({ success: false, message: "Ride not found." });
const ioOf = (req) => req.app?.get?.("io");

/** Can people still write about this request? (pure) */
export function chatOpen(request, now = new Date()) {
    const status = effectiveStatus(request, now);
    if (status === "open") return true;
    if (status !== "accepted") return false;
    if (request.rideStatus === "cancelled") return false;
    if (request.rideStatus !== "completed") return true;
    const times = request.statusTimes instanceof Map ? Object.fromEntries(request.statusTimes) : request.statusTimes || {};
    const done = times.completed ? new Date(times.completed).getTime() : new Date(request.updatedAt || now).getTime();
    return now.getTime() - done <= LIMITS.chatOpenHours * 3600000;
}

/** Clean message text: trimmed, at most 500 characters, not empty. */
export const cleanMessage = (value) => String(value ?? "").replace(/\s+\n/g, "\n").trim().slice(0, LIMITS.messageMaxLength);

export const toMessageView = (message, viewerRole) => ({
    id: String(message._id),
    from: message.from,
    mine: message.from === viewerRole,
    text: message.text,
    createdAt: message.createdAt,
    read: Boolean(message.readAt),
});

const firstName = (user) => user?.firstName || "";

/**
 * Who is asking, and which thread: { role: "client"|"driver", request, driver (profile), error }.
 * driverId: the thread the client opens (a driver profile id).
 */
async function resolveThread(req, driverId) {
    if (!isId(req.params.id)) return { error: "notFound" };
    const request = await RideRequest.findById(req.params.id).lean();
    if (!request) return { error: "notFound" };
    const userId = req.user.userId;

    if (sameUser(request.clientId, userId)) {
        if (!driverId) return { role: "client", request, driver: null };
        if (!isId(driverId)) return { error: "notFound" };
        const driver = await DriverProfile.findById(driverId).select("userId firstName status").lean();
        if (!driver) return { error: "notFound" };
        return { role: "client", request, driver };
    }

    const driver = await DriverProfile.findOne({ userId }).lean();
    if (!driver) return { error: "notFound" };
    const chosen = request.driverId && String(request.driverId) === String(driver._id);
    if (chosen) return { role: "driver", request, driver, chosen: true };
    // Another driver: while the request is open, or to read a thread he had.
    if (driverCanAnswer(driver, request)) return { role: "driver", request, driver, chosen: false };
    return { error: "notFound" };
}

/** May this person write in this thread now? Returns an error message or "". */
export async function writeRefusal({ role, request, driver, chosen }, now = new Date(), { Offer = RideOffer, Message = RideMessage } = {}) {
    if (!chatOpen(request, now)) return "This conversation is closed.";
    const status = effectiveStatus(request, now);
    if (role === "driver") {
        if (!chosen && status !== "open") return "The client chose another driver.";
        return "";
    }
    // The client: the chosen driver, a driver who sent a price, or one who already wrote.
    if (request.driverId && String(request.driverId) === String(driver._id)) return "";
    if (status !== "open") return "The client chose another driver.";
    const [offer, wrote] = await Promise.all([
        Offer.exists({ requestId: request._id, driverId: driver._id, status: { $in: ["pending", "accepted"] } }),
        Message.exists({ requestId: request._id, driverId: driver._id, from: "driver" }),
    ]);
    return offer || wrote ? "" : "This driver has not answered your request.";
}

/** The client's threads: one per driver, newest first, with unread counts. */
async function clientThreads(request) {
    const rows = await RideMessage.aggregate([
        { $match: { requestId: new mongoose.Types.ObjectId(String(request._id)) } },
        { $sort: { createdAt: 1 } },
        {
            $group: {
                _id: "$driverId",
                count: { $sum: 1 },
                unread: { $sum: { $cond: [{ $and: [{ $eq: ["$from", "driver"] }, { $eq: ["$readAt", null] }] }, 1, 0] } },
                last: { $last: "$$ROOT" },
            },
        },
        { $sort: { "last.createdAt": -1 } },
    ]);
    const profiles = await DriverProfile.find({ _id: { $in: rows.map((row) => row._id) } }).select("userId firstName lastName").lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage").lean();
    const imageOf = new Map(users.map((user) => [String(user._id), user.profileImage || ""]));
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    return rows.map((row) => {
        const profile = profileOf.get(String(row._id));
        return {
            driverId: String(row._id),
            name: profile ? [profile.firstName, profile.lastName ? `${String(profile.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "—",
            profileImage: profile ? imageOf.get(String(profile.userId)) || "" : "",
            count: row.count,
            unread: row.unread,
            last: toMessageView(row.last, "client"),
        };
    });
}

export async function getRideChat(req, res) {
    try {
        const now = new Date();
        const thread = await resolveThread(req, req.query.driverId);
        if (thread.error) return notFound(res);
        const { role, request, driver } = thread;

        if (role === "client" && !driver) {
            return res.status(200).json({ success: true, open: chatOpen(request, now), threads: await clientThreads(request) });
        }

        const filter = { requestId: request._id, driverId: driver._id };
        const messages = await RideMessage.find(filter).sort({ createdAt: 1 }).limit(LIMITS.maxMessagesPerThread).lean();
        // What the other person wrote is now read.
        const other = role === "client" ? "driver" : "client";
        if (messages.some((message) => message.from === other && !message.readAt)) {
            await RideMessage.updateMany({ ...filter, from: other, readAt: null }, { $set: { readAt: now } });
        }
        const refusal = await writeRefusal(thread, now);
        return res.status(200).json({
            success: true,
            open: chatOpen(request, now),
            canWrite: !refusal,
            reason: refusal,
            driverId: String(driver._id),
            messages: messages.map((message) => toMessageView(message, role)),
        });
    } catch (error) {
        console.error("[Driver] Chat error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the messages." });
    }
}

export async function sendRideMessage(req, res) {
    try {
        const now = new Date();
        const text = cleanMessage(req.body?.text);
        if (!text) return res.status(400).json({ success: false, message: "Write a message.", errors: { text: "Write a message." } });

        const thread = await resolveThread(req, req.body?.driverId);
        if (thread.error) return notFound(res);
        const { role, request, driver } = thread;
        if (!driver) return res.status(400).json({ success: false, message: "Choose the driver to write to." });
        if (await isPublisherSuspended(role === "client" ? driver.userId : request.clientId)) {
            return res.status(409).json({ success: false, message: "This person is not available." });
        }
        const refusal = await writeRefusal(thread, now);
        if (refusal) return res.status(409).json({ success: false, code: "CHAT_CLOSED", message: refusal });

        const count = await RideMessage.countDocuments({ requestId: request._id, driverId: driver._id });
        if (count >= LIMITS.maxMessagesPerThread) return res.status(429).json({ success: false, message: "Too many messages in this conversation. Call instead." });

        const message = await RideMessage.create({
            requestId: request._id,
            driverId: driver._id,
            driverUserId: driver.userId,
            clientId: request.clientId,
            from: role,
            text,
        });

        const toUserId = role === "client" ? driver.userId : request.clientId;
        let fromName = role === "driver" ? driver.firstName : "";
        if (role === "client") fromName = firstName(await User.findById(request.clientId).select("firstName").lean());
        notifyRideMessage({ io: ioOf(req), request, message: message.toObject(), toUserId, fromName });
        return res.status(201).json({ success: true, message: toMessageView(message.toObject(), role) });
    } catch (error) {
        console.error("[Driver] Send message error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your message." });
    }
}
