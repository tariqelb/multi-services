// backend/apps/main/controllers/reviews/dealController.js
//
// Deals of the services without bookings (property, vehicles, daily worker),
// main/models/ServiceDeal.js. A confirmed deal unlocks a "deal" review on
// each side.
//   POST   /api/deals                 { service, itemType, itemId, kind, note }   the client declares it
//   GET    /api/deals/item            ?service, itemType, itemId                 my deal for one publication
//   PATCH  /api/deals/:id             { action: "confirm" | "decline" }           the provider answers
//   DELETE /api/deals/:id                                                         the client withdraws (pending)
// The service says who the provider is (adapter.dealItem, see reviewAdapter.md);
// a finished daily worker job is confirmed at once (autoConfirm).

import ServiceDeal, { DEAL_ITEM_TYPES, DEAL_KINDS, DEAL_SERVICES } from "../../models/ServiceDeal.js";
import User from "../../models/User.js";
import UserReview from "../../models/UserReview.js";
import { getReviewAdapter } from "../../services/serviceRegistry.js";
import { isId, sameId, toObjectId } from "../../services/reviews/reviewCore.js";
import { notifyDealConfirmed, notifyDealDeclared, notifyDealDeclined } from "../../services/reviews/reviewNotifier.js";

const ioOf = (req) => req.app?.get?.("io") || null;
const notFound = (res, message = "Deal not found.") => res.status(404).json({ success: false, message });

/** { service, itemType, itemId, kind, note } of a declaration (pure, tested). */
export function readDealInput(body = {}) {
    const errors = {};
    const service = String(body.service || "");
    const itemType = String(body.itemType || "");
    if (!DEAL_SERVICES.includes(service)) errors.service = "Unknown service.";
    if (!DEAL_ITEM_TYPES.includes(itemType)) errors.itemType = "Unknown publication.";
    if (!isId(body.itemId)) errors.itemId = "Unknown publication.";
    const kind = DEAL_KINDS.includes(body.kind) ? body.kind : "";
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";
    return { data: { service, itemType, itemId: body.itemId, kind, note }, errors };
}

export const toDealView = (deal, viewerId) => ({
    id: String(deal._id),
    service: deal.service,
    itemType: deal.itemType,
    itemId: deal.itemId ? String(deal.itemId) : "",
    kind: deal.kind,
    title: deal.title,
    link: deal.link,
    note: deal.note,
    status: deal.status,
    declaredBy: deal.declaredBy,
    createdAt: deal.createdAt,
    confirmedAt: deal.confirmedAt,
    asClient: sameId(deal.clientId?._id || deal.clientId, viewerId),
});

export async function declareDeal(req, res) {
    try {
        const { data, errors } = readDealInput(req.body || {});
        if (Object.keys(errors).length) return res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
        const adapter = getReviewAdapter(data.service) || {};
        if (typeof adapter.dealItem !== "function") return res.status(400).json({ success: false, message: "Deals are not available in this service." });
        const clientId = req.user.userId;
        const item = await adapter.dealItem({ itemType: data.itemType, itemId: data.itemId, clientId });
        if (!item?.providerId) return notFound(res, "Publication not found.");
        if (sameId(item.providerId, clientId)) return res.status(400).json({ success: false, message: "This is your own publication." });
        const kind = (item.kinds || []).includes(data.kind) ? data.kind : item.kinds?.[0] || "job";

        const open = await ServiceDeal.findOne({ service: data.service, itemType: data.itemType, itemId: data.itemId, clientId, status: { $in: ["pending", "confirmed"] } }).lean();
        if (open) return res.status(409).json({ success: false, message: open.status === "pending" ? "Already sent: waiting for the owner's answer." : "Already confirmed.", deal: toDealView(open, clientId) });

        const now = new Date();
        const deal = await ServiceDeal.create({
            service: data.service,
            itemType: data.itemType,
            itemId: data.itemId,
            kind,
            providerId: item.providerId,
            clientId,
            title: item.title || "",
            link: item.link || "",
            note: data.note,
            declaredBy: "client",
            status: item.autoConfirm ? "confirmed" : "pending",
            ...(item.autoConfirm ? { answeredAt: now, confirmedAt: now } : {}),
        });
        if (item.autoConfirm) notifyDealConfirmed({ io: ioOf(req), deal, path: adapter.path, to: [deal.providerId] });
        else {
            const client = await User.findById(clientId).select("firstName lastName").lean();
            notifyDealDeclared({ io: ioOf(req), deal, clientName: [client?.firstName, client?.lastName ? `${client.lastName.charAt(0)}.` : ""].filter(Boolean).join(" "), path: adapter.path });
        }
        return res.status(201).json({ success: true, deal: toDealView(deal.toObject ? deal.toObject() : deal, clientId) });
    } catch (error) {
        console.error("[Deals] Declare error:", error);
        return res.status(500).json({ success: false, message: "Unable to save it." });
    }
}

export async function getItemDeal(req, res) {
    try {
        const { service, itemType, itemId } = req.query;
        if (!DEAL_SERVICES.includes(service) || !DEAL_ITEM_TYPES.includes(itemType) || !isId(itemId)) return res.status(200).json({ success: true, deal: null });
        const deal = await ServiceDeal.findOne({ service, itemType, itemId, clientId: req.user.userId, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).lean();
        if (!deal) return res.status(200).json({ success: true, deal: null });
        const rated = deal.status === "confirmed" && Boolean(await UserReview.exists({ service, kind: "deal", "subject.type": "deal", "subject.id": deal._id, reviewer: req.user.userId }));
        return res.status(200).json({ success: true, deal: { ...toDealView(deal, req.user.userId), rated } });
    } catch (error) {
        console.error("[Deals] Item error:", error);
        return res.status(500).json({ success: false, message: "Unable to load it." });
    }
}

export async function answerDeal(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const action = req.body?.action;
        if (!["confirm", "decline"].includes(action)) return res.status(400).json({ success: false, message: "Confirm or decline." });
        const now = new Date();
        const deal = await ServiceDeal.findOneAndUpdate(
            { _id: req.params.id, providerId: toObjectId(req.user.userId), status: "pending" },
            { $set: { status: action === "confirm" ? "confirmed" : "declined", answeredAt: now, ...(action === "confirm" ? { confirmedAt: now } : {}) } },
            { returnDocument: "after" }
        ).lean();
        if (!deal) return notFound(res);
        const path = getReviewAdapter(deal.service)?.path || "";
        if (action === "confirm") notifyDealConfirmed({ io: ioOf(req), deal, path });
        else notifyDealDeclined({ io: ioOf(req), deal, path });
        return res.status(200).json({ success: true, deal: toDealView(deal, req.user.userId) });
    } catch (error) {
        console.error("[Deals] Answer error:", error);
        return res.status(500).json({ success: false, message: "Unable to answer." });
    }
}

export async function withdrawDeal(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const deal = await ServiceDeal.findOneAndUpdate(
            { _id: req.params.id, clientId: toObjectId(req.user.userId), status: { $in: ["pending", "declined"] } },
            { $set: { status: "cancelled" } },
            { returnDocument: "after" }
        ).lean();
        return deal ? res.status(200).json({ success: true }) : notFound(res);
    } catch (error) {
        console.error("[Deals] Withdraw error:", error);
        return res.status(500).json({ success: false, message: "Unable to withdraw it." });
    }
}

