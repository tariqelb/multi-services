// backend/apps/workers/controllers/savedWorkerController.js
//
// Saved worker profiles ("Saved profiles" in the Daily worker sidebar).
//   GET    /api/workers/saved            my saved workers, newest saved first (cards)
//   GET    /api/workers/saved/ids        { ids } of the profiles I saved (to fill the bookmarks)
//   PUT    /api/workers/saved/:workerId  save a profile
//   DELETE /api/workers/saved/:workerId  remove it

import mongoose from "mongoose";

import User from "../../main/models/User.js";
import WorkerProfile from "../models/WorkerProfile.js";
import WorkerSaved from "../models/WorkerSaved.js";
import { toOfferCard } from "./workerController.js";
import { EMPTY_RATING, ratingsFor } from "./workerReviewController.js";

const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ""));
const SAVED_LIMIT = 200;

export async function savedWorkerIdsOf(userId, { Model = WorkerSaved } = {}) {
    if (!userId) return new Set();
    const rows = await Model.find({ userId }).select("workerId").lean();
    return new Set(rows.map((row) => String(row.workerId)));
}

export const listSavedWorkerIds = async (req, res) => {
    try {
        return res.status(200).json({ success: true, ids: [...(await savedWorkerIdsOf(req.user.userId))] });
    } catch (error) {
        console.error("[Workers] Saved ids error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your saved profiles." });
    }
};

/** Card of a whole profile: its first trade offer, like the list. */
export function savedCard(profile, owner, now = new Date()) {
    const offers = profile.offers || [];
    return toOfferCard({ ...profile, offers: offers[0] || {}, offersCount: offers.length || 1, owner }, now);
}

export const listSavedWorkers = async (req, res) => {
    try {
        const now = new Date();
        const saved = await WorkerSaved.find({ userId: req.user.userId }).sort({ createdAt: -1 }).limit(SAVED_LIMIT).lean();
        const ids = saved.map((row) => row.workerId);
        // Only profiles still published (a hidden or deleted one is left out).
        const profiles = await WorkerProfile.find({ _id: { $in: ids }, status: "active" }).select("-searchText").lean();
        const [owners, ratings] = await Promise.all([
            User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage accountStatus").lean(),
            ratingsFor(profiles.map((profile) => profile.userId)),
        ]);
        const ownerOf = new Map(owners.map((owner) => [String(owner._id), owner]));
        const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
        const workers = saved
            .map((row) => {
                const profile = profileOf.get(String(row.workerId));
                const owner = profile && ownerOf.get(String(profile.userId));
                if (!profile || !owner || owner.accountStatus === "suspended") return null;
                return { ...savedCard(profile, owner, now), rating: ratings.get(String(profile.userId)) || { ...EMPTY_RATING }, savedAt: row.createdAt, isSaved: true };
            })
            .filter(Boolean);
        return res.status(200).json({ success: true, workers, total: workers.length });
    } catch (error) {
        console.error("[Workers] Saved list error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your saved profiles." });
    }
};

export const setSavedWorker = async (req, res) => {
    try {
        const { workerId } = req.params;
        if (!isId(workerId)) return res.status(400).json({ success: false, message: "Invalid profile ID." });
        if (req.method === "DELETE") {
            await WorkerSaved.deleteOne({ userId: req.user.userId, workerId });
            return res.status(200).json({ success: true, isSaved: false });
        }
        const profile = await WorkerProfile.findOne({ _id: workerId, status: "active" }).select("_id userId").lean();
        if (!profile) return res.status(404).json({ success: false, message: "Worker not found." });
        if (String(profile.userId) === String(req.user.userId)) return res.status(400).json({ success: false, message: "This is your own profile." });
        await WorkerSaved.updateOne({ userId: req.user.userId, workerId: profile._id }, { $setOnInsert: { userId: req.user.userId, workerId: profile._id } }, { upsert: true });
        return res.status(200).json({ success: true, isSaved: true });
    } catch (error) {
        console.error("[Workers] Save error:", error);
        return res.status(500).json({ success: false, message: "Unable to save this profile." });
    }
};
