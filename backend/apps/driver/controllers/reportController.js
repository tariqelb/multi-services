// backend/apps/driver/controllers/reportController.js
// POST /api/driver/reports  { userId, role: driver|client, reason, comment, rideId?, tripId? }
// Anyone logged in reports a taxi driver or a client. One open report per
// person reported (a second one adds nothing until the team handled it).

import mongoose from "mongoose";

import User from "../../main/models/User.js";
import DriverProfile from "../models/DriverProfile.js";
import RideRequest from "../models/RideRequest.js";
import SharedTrip from "../models/SharedTrip.js";
import TaxiReport, { REPORT_REASONS } from "../models/TaxiReport.js";

const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ""));
const same = (a, b) => a != null && b != null && String(a) === String(b);

/** Checks the form: { data, errors }. */
export function buildReport(body = {}) {
    const errors = {};
    const role = ["driver", "client"].includes(body.role) ? body.role : null;
    if (!isId(body.userId)) errors.userId = "Choose the person to report.";
    if (!role) errors.role = "Driver or client?";
    const reason = role && REPORT_REASONS[role].includes(body.reason) ? body.reason : null;
    if (!reason) errors.reason = "Choose a reason.";
    const comment = String(body.comment || "").trim().slice(0, 1000);
    if (reason === "other" && comment.length < 5) errors.comment = "Tell us what happened.";
    return {
        data: { reportedUser: body.userId, role, reason, comment, rideId: isId(body.rideId) ? body.rideId : null, tripId: isId(body.tripId) ? body.tripId : null },
        errors,
    };
}

/** The reporter really met this person (ride or trip), or reports a published driver. */
async function canReport(reporter, data) {
    if (data.rideId) {
        const ride = await RideRequest.findById(data.rideId).select("clientId driverUserId").lean();
        if (!ride) return false;
        if (data.role === "driver") return same(ride.clientId, reporter) && same(ride.driverUserId, data.reportedUser);
        // A driver reports the client of a request he saw (sent a price or drove).
        return same(ride.clientId, data.reportedUser) && !same(reporter, data.reportedUser);
    }
    if (data.tripId) {
        const trip = await SharedTrip.findById(data.tripId).select("driverUserId passengers.userId").lean();
        if (!trip) return false;
        const passengers = (trip.passengers || []).map((passenger) => String(passenger.userId));
        if (data.role === "driver") return same(trip.driverUserId, data.reportedUser) && passengers.includes(String(reporter));
        return same(trip.driverUserId, reporter) && passengers.includes(String(data.reportedUser));
    }
    // From a driver's public page: he must have a driver profile.
    return data.role === "driver" && Boolean(await DriverProfile.exists({ userId: data.reportedUser }));
}

export async function createReport(req, res) {
    try {
        const { data, errors } = buildReport(req.body || {});
        if (Object.keys(errors).length) return res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
        if (same(data.reportedUser, req.user.userId)) return res.status(400).json({ success: false, message: "You cannot report yourself." });
        if (!(await User.exists({ _id: data.reportedUser }))) return res.status(404).json({ success: false, message: "Account not found." });
        if (!(await canReport(req.user.userId, data))) return res.status(403).json({ success: false, message: "You can only report a person you met through the Taxi service." });

        const open = await TaxiReport.exists({ reporter: req.user.userId, reportedUser: data.reportedUser, status: "open" });
        if (open) return res.status(409).json({ success: false, code: "ALREADY_REPORTED", message: "You already reported this person. Our team is checking it." });

        await TaxiReport.create({ ...data, reporter: req.user.userId });
        return res.status(201).json({ success: true });
    } catch (error) {
        console.error("[Driver] Report error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your report." });
    }
}
