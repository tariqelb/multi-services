// backend/apps/transporter/controllers/transportChatController.js
//
// Chat about a transport request: the client and each transporter talk in
// their own thread, before the client chooses (price, date, floors, items)
// and during the job.
//
//   GET  /api/transporter/requests/:id/chat                  client: the threads (one per transporter), unread counts
//   GET  /api/transporter/requests/:id/chat?transporterId=        client: one thread / transporter: his thread (marks as read)
//   POST /api/transporter/requests/:id/chat                  { text, transporterId (client) }
//
// Who may write:
//   - a transporter who can answer the request while it is open, or the chosen transporter;
//   - the client, to a transporter who sent a price or already wrote, or to the chosen transporter.
// The chat closes when the request is cancelled or expired, and two days after the delivery.

import mongoose from "mongoose";

import TransporterProfile from "../models/TransporterProfile.js";
import TransportMessage from "../models/TransportMessage.js";
import TransportOffer from "../models/TransportOffer.js";
import TransportRequest from "../models/TransportRequest.js";
import User from "../../main/models/User.js";
import { isPublisherSuspended } from "../../main/services/accountStatus.js";
import { LIMITS } from "../utils/transportOptions.js";
import { isId, sameUser } from "./transporterProfileController.js";
import { effectiveStatus, transporterCanAnswer } from "./transportRequestController.js";
import { notifyMessage } from "../services/transportNotifier.js";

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
 * Who is asking, and which thread: { role: "client"|"transporter", request, transporter (profile), error }.
 * transporterId: the thread the client opens (a transporter profile id).
 */
async function resolveThread(req, transporterId) {
    if (!isId(req.params.id)) return { error: "notFound" };
    const request = await TransportRequest.findById(req.params.id).lean();
    if (!request) return { error: "notFound" };
    const userId = req.user.userId;

    if (sameUser(request.clientId, userId)) {
        if (!transporterId) return { role: "client", request, transporter: null };
        if (!isId(transporterId)) return { error: "notFound" };
        const transporter = await TransporterProfile.findById(transporterId).select("userId firstName status").lean();
        if (!transporter) return { error: "notFound" };
        return { role: "client", request, transporter };
    }

    const transporter = await TransporterProfile.findOne({ userId }).lean();
    if (!transporter) return { error: "notFound" };
    const chosen = request.transporterId && String(request.transporterId) === String(transporter._id);
    if (chosen) return { role: "transporter", request, transporter, chosen: true };
    // Another transporter: while the request is open, or to read a thread he had.
    if (transporterCanAnswer(transporter, request)) return { role: "transporter", request, transporter, chosen: false };
    return { error: "notFound" };
}

/** May this person write in this thread now? Returns an error message or "". */
export async function writeRefusal({ role, request, transporter, chosen }, now = new Date(), { Offer = TransportOffer, Message = TransportMessage } = {}) {
    if (!chatOpen(request, now)) return "This conversation is closed.";
    const status = effectiveStatus(request, now);
    if (role === "transporter") {
        if (!chosen && status !== "open") return "The client chose another transporter.";
        return "";
    }
    // The client: the chosen transporter, a transporter who sent a price, or one who already wrote.
    if (request.transporterId && String(request.transporterId) === String(transporter._id)) return "";
    if (status !== "open") return "The client chose another transporter.";
    const [offer, wrote] = await Promise.all([
        Offer.exists({ requestId: request._id, transporterId: transporter._id, status: { $in: ["pending", "accepted"] } }),
        Message.exists({ requestId: request._id, transporterId: transporter._id, from: "transporter" }),
    ]);
    return offer || wrote ? "" : "This transporter has not answered your request.";
}

/** The client's threads: one per transporter, newest first, with unread counts. */
async function clientThreads(request) {
    const rows = await TransportMessage.aggregate([
        { $match: { requestId: new mongoose.Types.ObjectId(String(request._id)) } },
        { $sort: { createdAt: 1 } },
        {
            $group: {
                _id: "$transporterId",
                count: { $sum: 1 },
                unread: { $sum: { $cond: [{ $and: [{ $eq: ["$from", "transporter"] }, { $eq: ["$readAt", null] }] }, 1, 0] } },
                last: { $last: "$$ROOT" },
            },
        },
        { $sort: { "last.createdAt": -1 } },
    ]);
    const profiles = await TransporterProfile.find({ _id: { $in: rows.map((row) => row._id) } }).select("userId firstName lastName").lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage").lean();
    const imageOf = new Map(users.map((user) => [String(user._id), user.profileImage || ""]));
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    return rows.map((row) => {
        const profile = profileOf.get(String(row._id));
        return {
            transporterId: String(row._id),
            name: profile ? [profile.firstName, profile.lastName ? `${String(profile.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "—",
            profileImage: profile ? imageOf.get(String(profile.userId)) || "" : "",
            count: row.count,
            unread: row.unread,
            last: toMessageView(row.last, "client"),
        };
    });
}

export async function getTransportChat(req, res) {
    try {
        const now = new Date();
        const thread = await resolveThread(req, req.query.transporterId);
        if (thread.error) return notFound(res);
        const { role, request, transporter } = thread;

        if (role === "client" && !transporter) {
            return res.status(200).json({ success: true, open: chatOpen(request, now), threads: await clientThreads(request) });
        }

        const filter = { requestId: request._id, transporterId: transporter._id };
        const messages = await TransportMessage.find(filter).sort({ createdAt: 1 }).limit(LIMITS.maxMessagesPerThread).lean();
        // What the other person wrote is now read.
        const other = role === "client" ? "transporter" : "client";
        if (messages.some((message) => message.from === other && !message.readAt)) {
            await TransportMessage.updateMany({ ...filter, from: other, readAt: null }, { $set: { readAt: now } });
        }
        const refusal = await writeRefusal(thread, now);
        return res.status(200).json({
            success: true,
            open: chatOpen(request, now),
            canWrite: !refusal,
            reason: refusal,
            transporterId: String(transporter._id),
            messages: messages.map((message) => toMessageView(message, role)),
        });
    } catch (error) {
        console.error("[Transporter] Chat error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the messages." });
    }
}

export async function sendTransportMessage(req, res) {
    try {
        const now = new Date();
        const text = cleanMessage(req.body?.text);
        if (!text) return res.status(400).json({ success: false, message: "Write a message.", errors: { text: "Write a message." } });

        const thread = await resolveThread(req, req.body?.transporterId);
        if (thread.error) return notFound(res);
        const { role, request, transporter } = thread;
        if (!transporter) return res.status(400).json({ success: false, message: "Choose the transporter to write to." });
        if (await isPublisherSuspended(role === "client" ? transporter.userId : request.clientId)) {
            return res.status(409).json({ success: false, message: "This person is not available." });
        }
        const refusal = await writeRefusal(thread, now);
        if (refusal) return res.status(409).json({ success: false, code: "CHAT_CLOSED", message: refusal });

        const count = await TransportMessage.countDocuments({ requestId: request._id, transporterId: transporter._id });
        if (count >= LIMITS.maxMessagesPerThread) return res.status(429).json({ success: false, message: "Too many messages in this conversation. Call instead." });

        const message = await TransportMessage.create({
            requestId: request._id,
            transporterId: transporter._id,
            transporterUserId: transporter.userId,
            clientId: request.clientId,
            from: role,
            text,
        });

        const toUserId = role === "client" ? transporter.userId : request.clientId;
        let fromName = role === "transporter" ? transporter.firstName : "";
        if (role === "client") fromName = firstName(await User.findById(request.clientId).select("firstName").lean());
        notifyMessage({ io: ioOf(req), request, message: message.toObject(), toUserId, fromName });
        return res.status(201).json({ success: true, message: toMessageView(message.toObject(), role) });
    } catch (error) {
        console.error("[Transporter] Send message error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your message." });
    }
}
