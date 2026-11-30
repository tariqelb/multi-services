// backend/apps/workers/controllers/admin/jobAdminController.js
//
// Admin › Daily worker › Job requests: every request, with its status and
// number of interested workers. Delete removes the request, its answers and
// its files. Section "workerPublications" (read: see, write: delete).

import mongoose from "mongoose";

import WorkerJobRequest from "../../models/WorkerJobRequest.js";
import WorkerJobResponse from "../../models/WorkerJobResponse.js";
import User from "../../../main/models/User.js";
import { JOB_STATUSES } from "../../utils/jobOptions.js";
import { escapeRegex, normalize } from "../../utils/workerValidation.js";
import { removeJobRequest, toJobView } from "../jobController.js";
import { periodStart } from "./workerAdminController.js";

const MAX_ITEMS = 300;

export async function getAdminJobRequests(req, res) {
    try {
        const period = String(req.query.period || "all");
        const status = String(req.query.status || "");
        const filter = {};
        const start = periodStart(period);
        if (start) filter.createdAt = { $gte: start };
        if (JOB_STATUSES.includes(status)) filter.status = status;
        const q = normalize(req.query.q || "").trim().slice(0, 80);
        if (q) filter.searchText = { $regex: escapeRegex(q) };

        const [requests, statusRows] = await Promise.all([
            WorkerJobRequest.find(filter).sort({ createdAt: -1 }).limit(MAX_ITEMS).lean(),
            WorkerJobRequest.aggregate([{ $match: { ...filter, status: { $exists: true } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
        ]);
        const ids = requests.map((request) => request._id);
        const [clients, interested] = await Promise.all([
            User.find({ _id: { $in: [...new Set(requests.map((request) => String(request.userId)))] } }).select("firstName lastName email profileImage").lean(),
            ids.length
                ? WorkerJobResponse.aggregate([{ $match: { requestId: { $in: ids }, decision: "interested" } }, { $group: { _id: "$requestId", count: { $sum: 1 } } }])
                : [],
        ]);
        const clientOf = new Map(clients.map((client) => [String(client._id), client]));
        const interestedOf = new Map(interested.map((row) => [String(row._id), row.count]));

        return res.status(200).json({
            success: true,
            counts: Object.fromEntries(statusRows.map((row) => [row._id, row.count])),
            items: requests.map((request) => {
                const client = clientOf.get(String(request.userId));
                return {
                    ...toJobView(request, { full: true, client }),
                    clientEmail: client?.email || "",
                    interested: interestedOf.get(String(request._id)) || 0,
                };
            }),
        });
    } catch (error) {
        console.error("[Workers] Admin jobs error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve job requests." });
    }
}

export async function deleteAdminJobRequest(req, res) {
    try {
        if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) return res.status(400).json({ success: false, message: "Invalid request ID." });
        const request = await WorkerJobRequest.findById(req.params.id).lean();
        if (!request) return res.status(404).json({ success: false, message: "Request not found." });
        await removeJobRequest(request);
        console.log(`[Workers] Admin ${req.user?.userId} deleted job request ${request._id} of user ${request.userId}`);
        return res.status(200).json({ success: true, id: String(request._id) });
    } catch (error) {
        console.error("[Workers] Admin job delete error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete this request." });
    }
}
