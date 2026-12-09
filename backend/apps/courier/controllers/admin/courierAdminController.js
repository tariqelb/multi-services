// backend/apps/courier/controllers/admin/courierAdminController.js
//
// Admin of the Courier service.
//   GET    /api/courier/admin/statistics/:section?range=   overview, demand, prices, couriers
//   GET    /api/courier/admin/couriers?status&q&page   profiles (owner, vehicle, jobs)
//   PATCH  /api/courier/admin/couriers/:id             { status: active | hidden | blocked }
//   GET    /api/courier/admin/requests?status&q&page       delivery requests
//   POST   /api/courier/admin/requests/:id/cancel          cancel a request (abuse, spam)

import CourierProfile from "../../models/CourierProfile.js";
import DeliveryOffer from "../../models/DeliveryOffer.js";
import DeliveryRequest from "../../models/DeliveryRequest.js";
import User from "../../../main/models/User.js";
import { getRangeWindow } from "../../../main/utils/analytics.js";
import { escapeRegex } from "../../../main/utils/places.js";
import { COURIER_STAT_SECTIONS, computeCourierSection } from "../../services/courierStatistics.js";
import { isAvailable, isId } from "../courierProfileController.js";
import { effectiveStatus } from "../deliveryRequestController.js";
import { emitUpdate, placeText } from "../../services/deliveryNotifier.js";
import { normalize } from "../../utils/deliveryValidation.js";

const page = (req) => Math.max(1, Number.parseInt(req.query.page, 10) || 1);
const LIMIT = 20;

export async function getCourierStatistics(req, res) {
    try {
        if (!COURIER_STAT_SECTIONS.includes(req.params.section)) return res.status(404).json({ success: false, message: "Unknown statistics tab." });
        const window = getRangeWindow(req.query.range);
        const data = await computeCourierSection(req.params.section, window);
        return res.status(200).json({ success: true, range: window.range, section: req.params.section, ...data });
    } catch (error) {
        console.error(`[CourierAdmin] Statistics ${req.params.section} error:`, error);
        return res.status(500).json({ success: false, message: "Failed to load the delivery man statistics." });
    }
}

export async function listAdminCouriers(req, res) {
    try {
        const filter = {};
        if (["active", "hidden", "blocked"].includes(req.query.status)) filter.status = req.query.status;
        const words = normalize(req.query.q || "").trim().split(/\s+/).filter((word) => word.length > 1).slice(0, 5);
        if (words.length) filter.$and = words.map((word) => ({ searchText: { $regex: escapeRegex(word) } }));
        const current = page(req);
        const [profiles, total] = await Promise.all([
            CourierProfile.find(filter).sort({ createdAt: -1 }).skip((current - 1) * LIMIT).limit(LIMIT).lean(),
            CourierProfile.countDocuments(filter),
        ]);
        const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("firstName lastName email phoneNumber accountStatus profileImage").lean();
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        const now = new Date();
        return res.status(200).json({
            success: true,
            couriers: profiles.map((profile) => {
                const user = userOf.get(String(profile.userId));
                return {
                    id: String(profile._id),
                    userId: String(profile.userId),
                    name: [profile.firstName, profile.lastName].filter(Boolean).join(" "),
                    companyName: profile.companyName || "",
                    email: user?.email || "",
                    phone: user?.phoneNumber || "",
                    accountStatus: user?.accountStatus || "active",
                    profileImage: user?.profileImage || "",
                    baseCity: profile.baseCity,
                    serviceArea: profile.serviceArea,
                    vehicleType: profile.vehicle?.type,
                    capacityKg: profile.vehicle?.capacityKg || 0,
                    services: profile.services || [],
                    status: profile.status,
                    available: isAvailable(profile, now),
                    completedJobs: profile.completedJobs || 0,
                    views: profile.views || 0,
                    createdAt: profile.createdAt,
                };
            }),
            pagination: { page: current, limit: LIMIT, total, totalPages: Math.max(1, Math.ceil(total / LIMIT)) },
        });
    } catch (error) {
        console.error("[CourierAdmin] List error:", error);
        return res.status(500).json({ success: false, message: "Failed to load the delivery men." });
    }
}

export async function setAdminCourierStatus(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile." });
        const status = ["active", "hidden", "blocked"].includes(req.body?.status) ? req.body.status : null;
        if (!status) return res.status(400).json({ success: false, message: "Choose a status." });
        const update = status === "active" ? { status } : { status, available: false };
        const profile = await CourierProfile.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Delivery man not found." });
        if (status === "blocked") await DeliveryOffer.updateMany({ courierId: profile._id, status: "pending" }, { $set: { status: "withdrawn" } });
        return res.status(200).json({ success: true, status: profile.status });
    } catch (error) {
        console.error("[CourierAdmin] Status error:", error);
        return res.status(500).json({ success: false, message: "Failed to change the status." });
    }
}

export async function listAdminRequests(req, res) {
    try {
        const filter = {};
        const now = new Date();
        if (req.query.status === "open") Object.assign(filter, { status: "open", expiresAt: { $gt: now } });
        else if (req.query.status === "expired") filter.$or = [{ status: "expired" }, { status: "open", expiresAt: { $lte: now } }];
        else if (["accepted", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
        else if (req.query.status === "delivered") filter.jobStatus = "delivered";
        const q = String(req.query.q || "").trim().slice(0, 60);
        if (q) {
            const regex = { $regex: escapeRegex(q), $options: "i" };
            filter.$and = [{ $or: [{ "pickup.city": regex }, { "destination.city": regex }, { description: regex }] }];
        }
        const current = page(req);
        const [requests, total] = await Promise.all([
            DeliveryRequest.find(filter).sort({ createdAt: -1 }).skip((current - 1) * LIMIT).limit(LIMIT).lean(),
            DeliveryRequest.countDocuments(filter),
        ]);
        const offers = await DeliveryOffer.aggregate([{ $match: { requestId: { $in: requests.map((request) => request._id) } } }, { $group: { _id: "$requestId", count: { $sum: 1 } } }]);
        const offerCount = new Map(offers.map((row) => [String(row._id), row.count]));
        const userIds = requests.flatMap((request) => [request.clientId, request.courierUserId]).filter(Boolean);
        const users = await User.find({ _id: { $in: userIds } }).select("firstName lastName email").lean();
        const nameOf = new Map(users.map((user) => [String(user._id), [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email]));
        return res.status(200).json({
            success: true,
            requests: requests.map((request) => ({
                id: String(request._id),
                route: `${placeText(request.pickup)} → ${placeText(request.destination)}`,
                pickupCity: request.pickup?.city,
                destinationCity: request.destination?.city,
                kind: request.kind,
                category: request.category,
                description: request.description,
                weightKg: request.weightKg,
                when: request.when,
                scheduledAt: request.scheduledAt,
                status: effectiveStatus(request, now),
                jobStatus: request.jobStatus || "",
                price: request.price,
                offers: offerCount.get(String(request._id)) || 0,
                reached: (request.notifiedCouriers || []).length,
                client: nameOf.get(String(request.clientId)) || "",
                clientId: String(request.clientId),
                courier: request.courierUserId ? nameOf.get(String(request.courierUserId)) || "" : "",
                courierId: request.courierId ? String(request.courierId) : "",
                createdAt: request.createdAt,
            })),
            pagination: { page: current, limit: LIMIT, total, totalPages: Math.max(1, Math.ceil(total / LIMIT)) },
        });
    } catch (error) {
        console.error("[CourierAdmin] Requests error:", error);
        return res.status(500).json({ success: false, message: "Failed to load the requests." });
    }
}

export async function cancelAdminRequest(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid request." });
        const now = new Date();
        const request = await DeliveryRequest.findOneAndUpdate(
            { _id: req.params.id, status: { $in: ["open", "accepted"] }, jobStatus: { $nin: ["delivered"] } },
            { $set: { status: "cancelled", cancelledBy: "admin", cancelReason: "other", "statusTimes.cancelled": now } },
            { returnDocument: "after" }
        ).lean();
        if (!request) return res.status(409).json({ success: false, message: "This request cannot be cancelled." });
        if (request.jobStatus && request.jobStatus !== "cancelled") await DeliveryRequest.updateOne({ _id: request._id }, { $set: { jobStatus: "cancelled" } });
        await DeliveryOffer.updateMany({ requestId: request._id, status: "pending" }, { $set: { status: "expired", answeredAt: now } });
        emitUpdate(req.app?.get?.("io"), [request.clientId, request.courierUserId], { type: "request:cancelled", requestId: String(request._id) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[CourierAdmin] Cancel error:", error);
        return res.status(500).json({ success: false, message: "Failed to cancel the request." });
    }
}
