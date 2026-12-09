// backend/apps/transporter/controllers/admin/tripAdminController.js
//
// Admin of the return trips.
//   GET    /api/transporter/admin/trips?status&q&page    trips (route, date, space, bookings)
//   PATCH  /api/transporter/admin/trips/:id              { status: hidden | visible }  hide a trip (spam, abuse) or show it again

import TransportTrip from "../../models/TransportTrip.js";
import TripBooking from "../../models/TripBooking.js";
import User from "../../../main/models/User.js";
import { escapeRegex } from "../../../main/utils/places.js";
import { isId } from "../transporterProfileController.js";
import { kgLeft, tripStatus } from "../../utils/tripValidation.js";

const LIMIT = 20;

export async function listAdminTrips(req, res) {
    try {
        const now = new Date();
        const filter = {};
        if (["open", "full", "cancelled", "hidden"].includes(req.query.status)) filter.status = req.query.status;
        if (req.query.status === "done") filter.status = { $in: ["done", "open", "full"] };
        const q = String(req.query.q || "").trim().slice(0, 60);
        if (q) filter.route = { $regex: escapeRegex(q), $options: "i" };
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const [rows, total] = await Promise.all([
            TransportTrip.find(filter).sort({ createdAt: -1 }).skip((page - 1) * LIMIT).limit(LIMIT).lean(),
            TransportTrip.countDocuments(filter),
        ]);
        const trips = req.query.status === "done" ? rows.filter((trip) => tripStatus(trip, now) === "done") : rows;
        const pending = await TripBooking.aggregate([{ $match: { tripId: { $in: trips.map((trip) => trip._id) }, status: "pending" } }, { $group: { _id: "$tripId", count: { $sum: 1 } } }]);
        const pendingOf = new Map(pending.map((row) => [String(row._id), row.count]));
        const users = await User.find({ _id: { $in: trips.map((trip) => trip.transporterUserId) } }).select("firstName lastName email").lean();
        const nameOf = new Map(users.map((user) => [String(user._id), [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email]));
        return res.status(200).json({
            success: true,
            trips: trips.map((trip) => ({
                id: String(trip._id),
                route: [trip.fromCity, ...(trip.stops || []), trip.toCity].join(" → "),
                departureAt: trip.departureAt,
                flexibleDays: trip.flexibleDays || 0,
                repeatWeekly: Boolean(trip.repeatWeekly),
                vehicleType: trip.vehicleType,
                capacityKg: trip.capacityKg ?? null,
                kgLeft: kgLeft(trip),
                space: trip.space,
                price: trip.price || { mode: "agree" },
                status: tripStatus(trip, now),
                views: trip.views || 0,
                contacts: trip.contacts || 0,
                bookings: trip.bookings || 0,
                accepted: trip.accepted || 0,
                pending: pendingOf.get(String(trip._id)) || 0,
                alerted: trip.alerted || 0,
                transporter: nameOf.get(String(trip.transporterUserId)) || "",
                transporterId: String(trip.transporterId),
                transporterUserId: String(trip.transporterUserId),
                createdAt: trip.createdAt,
            })),
            pagination: { page, limit: LIMIT, total, totalPages: Math.max(1, Math.ceil(total / LIMIT)) },
        });
    } catch (error) {
        console.error("[TransporterAdmin] Trips error:", error);
        return res.status(500).json({ success: false, message: "Failed to load the trips." });
    }
}

export async function setAdminTripStatus(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid trip." });
        const trip = await TransportTrip.findById(req.params.id).lean();
        if (!trip) return res.status(404).json({ success: false, message: "Trip not found." });
        if (req.body?.status === "hidden") {
            if (trip.status === "hidden") return res.status(200).json({ success: true, status: "hidden" });
            await TransportTrip.updateOne({ _id: trip._id }, { $set: { status: "hidden", statusBeforeHidden: trip.status, repeatWeekly: false } });
            await TripBooking.updateMany({ tripId: trip._id, status: "pending" }, { $set: { status: "refused", answer: "Trip removed", answeredAt: new Date() } });
            return res.status(200).json({ success: true, status: "hidden" });
        }
        if (req.body?.status === "visible") {
            if (trip.status !== "hidden") return res.status(200).json({ success: true, status: trip.status });
            const status = ["open", "full", "done", "cancelled"].includes(trip.statusBeforeHidden) ? trip.statusBeforeHidden : "open";
            await TransportTrip.updateOne({ _id: trip._id }, { $set: { status, statusBeforeHidden: null } });
            return res.status(200).json({ success: true, status });
        }
        return res.status(400).json({ success: false, message: "Choose hidden or visible." });
    } catch (error) {
        console.error("[TransporterAdmin] Trip status error:", error);
        return res.status(500).json({ success: false, message: "Failed to change the trip." });
    }
}
