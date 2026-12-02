// backend/apps/driver/controllers/admin/taxiAdminController.js
//
// Admin › Taxi Driver:
//   GET    /api/driver/admin/statistics?range=7d|30d|90d|365d|all   everything (requests, prices, cities, parcels...)
//   GET    /api/driver/admin/statistics/:section?range=            one tab: overview, demand, prices, parcels,
//          scheduled, community, drivers
//   GET    /api/driver/admin/reports?status=open|resolved|dismissed|all&page
//   PATCH  /api/driver/admin/reports/:id      { status, adminNote }
//   GET    /api/driver/admin/blocks           blocked drivers and clients
//   POST   /api/driver/admin/blocks           { userId, scope: driver|client, reason, reportId? }
//   DELETE /api/driver/admin/blocks/:id
//   GET    /api/driver/admin/people?q=        find a person to block (name, email, phone)

import mongoose from "mongoose";

import User from "../../../main/models/User.js";
import DriverProfile from "../../models/DriverProfile.js";
import RideOffer from "../../models/RideOffer.js";
import RideRequest from "../../models/RideRequest.js";
import SharedTrip from "../../models/SharedTrip.js";
import TaxiBlock from "../../models/TaxiBlock.js";
import TaxiReport, { REPORT_STATUSES } from "../../models/TaxiReport.js";
import { getRangeWindow } from "../../../main/utils/analytics.js";
import { escapeRegex } from "../../utils/geo.js";
import { emitUpdate } from "../../services/rideNotifier.js";
import { TAXI_STAT_SECTIONS, computeTaxiSection, computeTaxiStatistics } from "../../services/taxiStatistics.js";

const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ""));
const oid = (value) => new mongoose.Types.ObjectId(String(value));
const ioOf = (req) => req.app?.get?.("io");
const PERSON_FIELDS = "firstName lastName email phoneNumber profileImage accountStatus createdAt";

const personView = (user) =>
    user
        ? {
              id: String(user._id),
              name: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "",
              email: user.email || "",
              phone: user.phoneNumber || "",
              profileImage: user.profileImage || "",
              accountStatus: user.accountStatus || "active",
          }
        : null;

const peopleById = async (ids) => {
    const unique = [...new Set(ids.filter(Boolean).map(String))].filter(isId);
    if (!unique.length) return new Map();
    const users = await User.find({ _id: { $in: unique.map(oid) } }).select(PERSON_FIELDS).lean();
    return new Map(users.map((user) => [String(user._id), personView(user)]));
};

/* --------------------------------------------------
   Statistics (see services/taxiStatistics.js)
-------------------------------------------------- */

export { computeTaxiStatistics };

/** GET /admin/statistics — everything (before the tabs; kept for old pages). */
export async function getTaxiStatistics(req, res) {
    try {
        const window = getRangeWindow(req.query.range);
        const data = await computeTaxiStatistics(window);
        return res.status(200).json({ success: true, range: window.range, ...data });
    } catch (error) {
        console.error("[TaxiAdmin] Statistics error:", error);
        return res.status(500).json({ success: false, message: "Failed to load the taxi statistics." });
    }
}

/** GET /admin/statistics/:section — one tab: overview, demand, prices, parcels, scheduled, community, drivers. */
export async function getTaxiStatisticsSection(req, res) {
    try {
        if (!TAXI_STAT_SECTIONS.includes(req.params.section)) return res.status(404).json({ success: false, message: "Unknown statistics tab." });
        const window = getRangeWindow(req.query.range);
        const data = await computeTaxiSection(req.params.section, window);
        return res.status(200).json({ success: true, range: window.range, section: req.params.section, ...data });
    } catch (error) {
        console.error(`[TaxiAdmin] Statistics ${req.params.section} error:`, error);
        return res.status(500).json({ success: false, message: "Failed to load the taxi statistics." });
    }
}

/* --------------------------------------------------
   Reports
-------------------------------------------------- */

export async function listReports(req, res) {
    try {
        const status = REPORT_STATUSES.includes(req.query.status) ? req.query.status : req.query.status === "all" ? null : "open";
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = 20;
        const filter = status ? { status } : {};
        const [rows, total, counts] = await Promise.all([
            TaxiReport.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            TaxiReport.countDocuments(filter),
            TaxiReport.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        ]);
        const reportedIds = rows.map((row) => row.reportedUser);
        const [people, blocks, history] = await Promise.all([
            peopleById([...rows.map((row) => row.reporter), ...reportedIds]),
            TaxiBlock.find({ userId: { $in: reportedIds } }).select("userId scope").lean(),
            // How many times each reported person was reported (all time).
            TaxiReport.aggregate([{ $match: { reportedUser: { $in: reportedIds } } }, { $group: { _id: "$reportedUser", count: { $sum: 1 } } }]),
        ]);
        const blocked = new Set(blocks.map((block) => `${block.userId}:${block.scope}`));
        const timesReported = new Map(history.map((row) => [String(row._id), row.count]));

        return res.status(200).json({
            success: true,
            reports: rows.map((row) => ({
                id: String(row._id),
                role: row.role,
                reason: row.reason,
                comment: row.comment,
                status: row.status,
                adminNote: row.adminNote,
                rideId: row.rideId ? String(row.rideId) : "",
                tripId: row.tripId ? String(row.tripId) : "",
                createdAt: row.createdAt,
                handledAt: row.handledAt,
                reporter: people.get(String(row.reporter)) || null,
                reported: people.get(String(row.reportedUser)) || { id: String(row.reportedUser), name: "" },
                reportedBlocked: blocked.has(`${row.reportedUser}:${row.role}`),
                timesReported: timesReported.get(String(row.reportedUser)) || 1,
            })),
            counts: Object.fromEntries(REPORT_STATUSES.map((name) => [name, counts.find((row) => row._id === name)?.count || 0])),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[TaxiAdmin] Reports error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the reports." });
    }
}

export async function updateReport(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(404).json({ success: false, message: "Report not found." });
        const status = REPORT_STATUSES.includes(req.body?.status) ? req.body.status : null;
        const update = { handledBy: req.user.userId, handledAt: new Date() };
        if (status) update.status = status;
        if (typeof req.body?.adminNote === "string") update.adminNote = req.body.adminNote.trim().slice(0, 1000);
        const report = await TaxiReport.findByIdAndUpdate(req.params.id, { $set: update }, { returnDocument: "after" }).lean();
        if (!report) return res.status(404).json({ success: false, message: "Report not found." });
        return res.status(200).json({ success: true, report: { id: String(report._id), status: report.status, adminNote: report.adminNote } });
    } catch (error) {
        console.error("[TaxiAdmin] Report update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the report." });
    }
}

/* --------------------------------------------------
   Blocking
-------------------------------------------------- */

export async function listBlocks(_req, res) {
    try {
        const rows = await TaxiBlock.find({}).sort({ createdAt: -1 }).limit(500).lean();
        const people = await peopleById([...rows.map((row) => row.userId), ...rows.map((row) => row.blockedBy)]);
        return res.status(200).json({
            success: true,
            blocks: rows.map((row) => ({
                id: String(row._id),
                scope: row.scope,
                reason: row.reason,
                createdAt: row.createdAt,
                person: people.get(String(row.userId)) || { id: String(row.userId), name: "" },
                blockedBy: people.get(String(row.blockedBy))?.name || "",
            })),
        });
    } catch (error) {
        console.error("[TaxiAdmin] Blocks error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the blocked people." });
    }
}

/** Driver block: his profile is blocked (hidden, offline), his open prices withdrawn, his coming trips cancelled. */
async function applyDriverBlock(userId, io) {
    const profile = await DriverProfile.findOneAndUpdate({ userId }, { $set: { status: "blocked", online: false } }, { returnDocument: "after" }).lean();
    await RideOffer.updateMany({ driverUserId: userId, status: "pending" }, { $set: { status: "withdrawn" } });
    const trips = await SharedTrip.find({ driverUserId: userId, status: { $in: ["open", "full"] } }).select("_id passengers").lean();
    if (trips.length) {
        await SharedTrip.updateMany({ _id: { $in: trips.map((trip) => trip._id) } }, { $set: { status: "cancelled" } });
        trips.forEach((trip) => emitUpdate(io, (trip.passengers || []).map((passenger) => passenger.userId), { type: "trip:update", tripId: String(trip._id) }));
    }
    return profile;
}

/** Client block: his open requests are cancelled. */
async function applyClientBlock(userId) {
    await RideRequest.updateMany({ clientId: userId, status: "open" }, { $set: { status: "cancelled", cancelledBy: "system" } });
}

export async function createBlock(req, res) {
    try {
        const { userId, scope } = req.body || {};
        if (!isId(userId) || !["driver", "client"].includes(scope)) return res.status(400).json({ success: false, message: "Choose a person and driver or client." });
        if (String(userId) === String(req.user.userId)) return res.status(400).json({ success: false, message: "You cannot block yourself." });
        const user = await User.findById(userId).select("_id role").lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (String(user.role || "").toLowerCase() === "admin") return res.status(400).json({ success: false, message: "An admin cannot be blocked." });

        const reason = String(req.body.reason || "").trim().slice(0, 500);
        const reportId = isId(req.body.reportId) ? req.body.reportId : null;
        const block = await TaxiBlock.findOneAndUpdate(
            { userId, scope },
            { $set: { reason, reportId, blockedBy: req.user.userId } },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        ).lean();

        if (scope === "driver") await applyDriverBlock(oid(userId), ioOf(req));
        else await applyClientBlock(oid(userId));
        if (reportId) await TaxiReport.updateOne({ _id: reportId, status: "open" }, { $set: { status: "resolved", handledBy: req.user.userId, handledAt: new Date() } });

        return res.status(201).json({ success: true, block: { id: String(block._id), scope: block.scope } });
    } catch (error) {
        console.error("[TaxiAdmin] Block error:", error);
        return res.status(500).json({ success: false, message: "Unable to block this person." });
    }
}

export async function removeBlock(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(404).json({ success: false, message: "Not found." });
        const block = await TaxiBlock.findByIdAndDelete(req.params.id).lean();
        if (!block) return res.status(404).json({ success: false, message: "Not found." });
        // The driver profile comes back hidden: the driver shows it again himself.
        if (block.scope === "driver") await DriverProfile.updateOne({ userId: block.userId, status: "blocked" }, { $set: { status: "hidden" } });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[TaxiAdmin] Unblock error:", error);
        return res.status(500).json({ success: false, message: "Unable to unblock this person." });
    }
}

/** Find a person: name, email or phone. With his driver profile and blocks. */
export async function searchPeople(req, res) {
    try {
        const q = String(req.query.q || "").trim().slice(0, 80);
        if (q.length < 2) return res.status(200).json({ success: true, people: [] });
        const pattern = new RegExp(escapeRegex(q), "i");
        const users = await User.find({ $or: [{ firstName: pattern }, { lastName: pattern }, { email: pattern }, { phoneNumber: pattern }] })
            .select(PERSON_FIELDS)
            .limit(15)
            .lean();
        const ids = users.map((user) => user._id);
        const [profiles, blocks] = await Promise.all([
            DriverProfile.find({ userId: { $in: ids } }).select("userId baseCity status taxiNumber").lean(),
            TaxiBlock.find({ userId: { $in: ids } }).select("userId scope").lean(),
        ]);
        const profileOf = new Map(profiles.map((profile) => [String(profile.userId), profile]));
        return res.status(200).json({
            success: true,
            people: users.map((user) => {
                const profile = profileOf.get(String(user._id));
                return {
                    ...personView(user),
                    driver: profile ? { id: String(profile._id), baseCity: profile.baseCity, status: profile.status, taxiNumber: profile.taxiNumber || "" } : null,
                    blocked: blocks.filter((block) => String(block.userId) === String(user._id)).map((block) => block.scope),
                };
            }),
        });
    } catch (error) {
        console.error("[TaxiAdmin] People error:", error);
        return res.status(500).json({ success: false, message: "Unable to search." });
    }
}
