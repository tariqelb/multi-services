// backend/apps/courier/controllers/deliveryChatController.js
//
// Chat about a delivery request: the client and each courier talk in
// their own thread, before the client chooses (price, time, address, items)
// and during the job.
//
//   GET  /api/courier/requests/:id/chat                  client: the threads (one per courier), unread counts
//   GET  /api/courier/requests/:id/chat?courierId=        client: one thread / courier: his thread (marks as read)
//   POST /api/courier/requests/:id/chat                  { text, courierId (client) }
//
// Who may write:
//   - a courier who can answer the request while it is open, or the chosen courier;
//   - the client, to a courier who sent a price or already wrote, or to the chosen courier.
// The chat closes when the request is cancelled or expired, and two days after the delivery.

import mongoose from "mongoose";

import CourierProfile from "../models/CourierProfile.js";
import DeliveryMessage from "../models/DeliveryMessage.js";
import DeliveryOffer from "../models/DeliveryOffer.js";
import DeliveryRequest from "../models/DeliveryRequest.js";
import User from "../../main/models/User.js";
import { isPublisherSuspended } from "../../main/services/accountStatus.js";
import { LIMITS } from "../utils/deliveryOptions.js";
import { isId, sameUser } from "./courierProfileController.js";
import { effectiveStatus, courierCanAnswer } from "./deliveryRequestController.js";
import { notifyMessage } from "../services/deliveryNotifier.js";

const notFound = (res) => res.status(404).json({ success: false, message: "Request not found." });
const ioOf = (req) => req.app?.get?.("io");

/** Can people still write about this request? (pure) */
export function chatOpen(request, now = new Date()) {
    const status = effectiveStatus(request, now);
    if (status === "open") return true;
    if (status !== "accepted") return false;
    if (request.jobStatus === "cancelled") return false;
    if (request.jobStatus !== "delivered") return true;
    const times = request.statusTimes instanceof Map ? Object.fromEntries(request.statusTimes) : request.statusTimes || {};
    const done = times.delivered ? new Date(times.delivered).getTime() : new Date(request.updatedAt || now).getTime();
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
 * Who is asking, and which thread: { role: "client"|"courier", request, courier (profile), error }.
 * courierId: the thread the client opens (a courier profile id).
 */
async function resolveThread(req, courierId) {
    if (!isId(req.params.id)) return { error: "notFound" };
    const request = await DeliveryRequest.findById(req.params.id).lean();
    if (!request) return { error: "notFound" };
    const userId = req.user.userId;

    if (sameUser(request.clientId, userId)) {
        if (!courierId) return { role: "client", request, courier: null };
        if (!isId(courierId)) return { error: "notFound" };
        const courier = await CourierProfile.findById(courierId).select("userId firstName status").lean();
        if (!courier) return { error: "notFound" };
        return { role: "client", request, courier };
    }

    const courier = await CourierProfile.findOne({ userId }).lean();
    if (!courier) return { error: "notFound" };
    const chosen = request.courierId && String(request.courierId) === String(courier._id);
    if (chosen) return { role: "courier", request, courier, chosen: true };
    // Another courier: while the request is open, or to read a thread he had.
    if (courierCanAnswer(courier, request)) return { role: "courier", request, courier, chosen: false };
    return { error: "notFound" };
}

/** May this person write in this thread now? Returns an error message or "". */
export async function writeRefusal({ role, request, courier, chosen }, now = new Date(), { Offer = DeliveryOffer, Message = DeliveryMessage } = {}) {
    if (!chatOpen(request, now)) return "This conversation is closed.";
    const status = effectiveStatus(request, now);
    if (role === "courier") {
        if (!chosen && status !== "open") return "The client chose another delivery man.";
        return "";
    }
    // The client: the chosen courier, a courier who sent a price, or one who already wrote.
    if (request.courierId && String(request.courierId) === String(courier._id)) return "";
    if (status !== "open") return "The client chose another delivery man.";
    const [offer, wrote] = await Promise.all([
        Offer.exists({ requestId: request._id, courierId: courier._id, status: { $in: ["pending", "accepted"] } }),
        Message.exists({ requestId: request._id, courierId: courier._id, from: "courier" }),
    ]);
    return offer || wrote ? "" : "This delivery man has not answered your request.";
}

/** The client's threads: one per courier, newest first, with unread counts. */
async function clientThreads(request) {
    const rows = await DeliveryMessage.aggregate([
        { $match: { requestId: new mongoose.Types.ObjectId(String(request._id)) } },
        { $sort: { createdAt: 1 } },
        {
            $group: {
                _id: "$courierId",
                count: { $sum: 1 },
                unread: { $sum: { $cond: [{ $and: [{ $eq: ["$from", "courier"] }, { $eq: ["$readAt", null] }] }, 1, 0] } },
                last: { $last: "$$ROOT" },
            },
        },
        { $sort: { "last.createdAt": -1 } },
    ]);
    const profiles = await CourierProfile.find({ _id: { $in: rows.map((row) => row._id) } }).select("userId firstName lastName").lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage").lean();
    const imageOf = new Map(users.map((user) => [String(user._id), user.profileImage || ""]));
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    return rows.map((row) => {
        const profile = profileOf.get(String(row._id));
        return {
            courierId: String(row._id),
            name: profile ? [profile.firstName, profile.lastName ? `${String(profile.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "—",
            profileImage: profile ? imageOf.get(String(profile.userId)) || "" : "",
            count: row.count,
            unread: row.unread,
            last: toMessageView(row.last, "client"),
        };
    });
}

export async function getDeliveryChat(req, res) {
    try {
        const now = new Date();
        const thread = await resolveThread(req, req.query.courierId);
        if (thread.error) return notFound(res);
        const { role, request, courier } = thread;

        if (role === "client" && !courier) {
            return res.status(200).json({ success: true, open: chatOpen(request, now), threads: await clientThreads(request) });
        }

        const filter = { requestId: request._id, courierId: courier._id };
        const messages = await DeliveryMessage.find(filter).sort({ createdAt: 1 }).limit(LIMITS.maxMessagesPerThread).lean();
        // What the other person wrote is now read.
        const other = role === "client" ? "courier" : "client";
        if (messages.some((message) => message.from === other && !message.readAt)) {
            await DeliveryMessage.updateMany({ ...filter, from: other, readAt: null }, { $set: { readAt: now } });
        }
        const refusal = await writeRefusal(thread, now);
        return res.status(200).json({
            success: true,
            open: chatOpen(request, now),
            canWrite: !refusal,
            reason: refusal,
            courierId: String(courier._id),
            messages: messages.map((message) => toMessageView(message, role)),
        });
    } catch (error) {
        console.error("[Courier] Chat error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the messages." });
    }
}

export async function sendDeliveryMessage(req, res) {
    try {
        const now = new Date();
        const text = cleanMessage(req.body?.text);
        if (!text) return res.status(400).json({ success: false, message: "Write a message.", errors: { text: "Write a message." } });

        const thread = await resolveThread(req, req.body?.courierId);
        if (thread.error) return notFound(res);
        const { role, request, courier } = thread;
        if (!courier) return res.status(400).json({ success: false, message: "Choose the delivery man to write to." });
        if (await isPublisherSuspended(role === "client" ? courier.userId : request.clientId)) {
            return res.status(409).json({ success: false, message: "This person is not available." });
        }
        const refusal = await writeRefusal(thread, now);
        if (refusal) return res.status(409).json({ success: false, code: "CHAT_CLOSED", message: refusal });

        const count = await DeliveryMessage.countDocuments({ requestId: request._id, courierId: courier._id });
        if (count >= LIMITS.maxMessagesPerThread) return res.status(429).json({ success: false, message: "Too many messages in this conversation. Call instead." });

        const message = await DeliveryMessage.create({
            requestId: request._id,
            courierId: courier._id,
            courierUserId: courier.userId,
            clientId: request.clientId,
            from: role,
            text,
        });

        const toUserId = role === "client" ? courier.userId : request.clientId;
        let fromName = role === "courier" ? courier.firstName : "";
        if (role === "client") fromName = firstName(await User.findById(request.clientId).select("firstName").lean());
        notifyMessage({ io: ioOf(req), request, message: message.toObject(), toUserId, fromName });
        return res.status(201).json({ success: true, message: toMessageView(message.toObject(), role) });
    } catch (error) {
        console.error("[Courier] Send message error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your message." });
    }
}
