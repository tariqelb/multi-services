// backend/apps/workers/controllers/externalProfiles/externalProfileController.js
//
// Worker profiles collected from other websites (Admin > Daily worker >
// External profiles), shown in Daily worker > Other websites > All profiles.
//
//   GET  /api/workers/external-profiles
//        ?q=&trade=&city=&source=&minRating=&sort=newest|rating|clicks&page=&limit=
//        -> { listings, pagination, facets: { sources, trades, cities } }
//   GET  /api/workers/external-profiles/:id
//   POST /api/workers/external-profiles/:id/click     a visitor opened it on its website
//   POST /api/workers/external-profiles/refresh        (admin) re-read the 10 oldest
//   POST /api/workers/external-profiles/cleanup        (admin) remove profiles that are not workers

import mongoose from "mongoose";

import WorkerExternalProfile from "../../models/WorkerExternalProfile.js";
import { runExternalListingsJob } from "../../jobs/externalProfilesRefreshJob.js";
import { isBotRequest } from "../../../main/utils/analytics.js";
import { checkWorkerListing, REJECT_REASONS } from "../../services/externalProfiles/workerCheck.js";
import { removeListings } from "../../services/externalProfiles/removedListings.js";
import { OTHER_TRADE, TRADE_IDS } from "../../data/workerTrades.js";
import { recordExternal } from "../statsTrackingController.js";
import { findMixedPage } from "../../../main/utils/mixedSources.js";

const SORTS = {
    newest: { createdAt: -1 },
    rating: { rating: -1, reviewCount: -1, createdAt: -1 },
    clicks: { clicks: -1, createdAt: -1 },
};

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const number = (value) => {
    if (value === undefined || value === null || value === "") return null;
    const parsed = Number(String(value).replace(/[\s,]/g, ""));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};
const errorMessage = (error) => (error instanceof Error ? error.message : "An unexpected error occurred.");

/** Query string -> MongoDB filter (active listings only). */
export function buildListFilter(query = {}) {
    const filter = { status: "active" };
    const and = [];

    if (TRADE_IDS.has(query.trade) || query.trade === OTHER_TRADE) filter.trade = query.trade;
    if (query.city && query.city !== "all") filter.city = new RegExp(`^${escapeRegex(String(query.city).trim().slice(0, 100))}$`, "i");
    if (query.source && query.source !== "all") {
        const host = String(query.source).trim().toLowerCase().replace(/^www\./, "").slice(0, 100);
        filter.sourceDomain = { $in: [host, `www.${host}`] };
    }

    const minRating = number(query.minRating);
    if (minRating && minRating <= 5) filter.rating = { $gte: minRating };

    const text = String(query.q || "").trim().slice(0, 100);
    if (text) {
        const pattern = new RegExp(escapeRegex(text), "i");
        and.push({ $or: [{ title: pattern }, { tradeText: pattern }, { city: pattern }, { description: pattern }] });
    }
    if (and.length) filter.$and = and;
    return filter;
}

// GET /api/workers/external-profiles
export async function getExternalListings(req, res) {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const filter = buildListFilter(req.query);
        const sort = SORTS[req.query.sort] || SORTS.newest;

        const [listings, total, sources, trades, cities] = await Promise.all([
            // "Newest" (the default): websites mixed, not one after the other.
            sort === SORTS.newest
                ? findMixedPage(WorkerExternalProfile, filter, { page, limit, select: "-description -contentHash -lastError" })
                : WorkerExternalProfile.find(filter)
                      .select("-description -contentHash -lastError")
                      .sort(sort)
                      .skip((page - 1) * limit)
                      .limit(limit)
                      .lean(),
            WorkerExternalProfile.countDocuments(filter),
            // Filter choices: every active listing (not only this page).
            WorkerExternalProfile.aggregate([
                { $match: { status: "active" } },
                { $group: { _id: "$sourceDomain", sourceName: { $first: "$sourceName" }, count: { $sum: 1 } } },
                { $sort: { count: -1 } },
            ]),
            WorkerExternalProfile.distinct("trade", { status: "active", trade: { $ne: "" } }),
            WorkerExternalProfile.distinct("city", { status: "active", city: { $ne: "" } }),
        ]);

        return res.status(200).json({
            success: true,
            listings,
            pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
            facets: {
                sources: sources.map((source) => ({
                    hostname: String(source._id || "").replace(/^www\./, ""),
                    sourceName: source.sourceName || String(source._id || "").replace(/^www\./, ""),
                    count: source.count,
                })),
                trades: trades.sort((a, b) => a.localeCompare(b)),
                cities: cities.sort((a, b) => a.localeCompare(b)),
            },
        });
    } catch (error) {
        console.error("[WorkerExternalProfiles] List error:", error);
        return res.status(500).json({ success: false, message: "Could not load the external profiles." });
    }
}

// GET /api/workers/external-profiles/:id
export async function getExternalListingById(req, res) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile ID." });
        const listing = await WorkerExternalProfile.findOne({ _id: req.params.id, status: "active" }).lean();
        if (!listing) return res.status(404).json({ success: false, message: "External profile not found." });
        return res.status(200).json({ success: true, listing });
    } catch (error) {
        return res.status(400).json({ success: false, message: errorMessage(error) });
    }
}

// POST /api/workers/external-profiles/:id/click
export async function trackExternalListingClick(req, res) {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid profile ID." });
        if (isBotRequest(req)) return res.status(200).json({ success: true, counted: false });

        const listing = await WorkerExternalProfile.findOneAndUpdate(
            { _id: req.params.id, status: "active" },
            { $inc: { clicks: 1 }, $set: { lastClickedAt: new Date() } },
            { returnDocument: "after" },
        )
            .select("clicks title trade city sourceDomain")
            .lean();
        if (!listing) return res.status(404).json({ success: false, message: "External profile not found." });
        // Daily worker › Statistics: which websites, trades and cities.
        recordExternal(req, listing);

        return res.status(200).json({ success: true, counted: true, clicks: listing.clicks });
    } catch (error) {
        return res.status(500).json({ success: false, message: errorMessage(error) });
    }
}

/**
 * Saved profiles that are not workers (hotels or cars collected from general
 * websites, client requests, pages without a real title).
 * Pure helper, exported for tests.
 */
export function findNonWorkerProfiles(listings = []) {
    const rejected = [];
    for (const listing of listings) {
        const check = checkWorkerListing(listing);
        if (!check.ok) rejected.push({ listing, reason: check.reason });
    }
    return rejected;
}

// POST /api/workers/external-profiles/cleanup (admin)
// body { dryRun?: boolean } -> removes saved profiles that are not workers
// and remembers them so the collector never adds them again.
export async function cleanupNonWorkerProfiles(req, res, deps = {}) {
    const Model = deps.Model || WorkerExternalProfile;
    const remove = deps.removeImpl || removeListings;
    const dryRun = req.body?.dryRun === true || req.body?.dryRun === "true";

    try {
        const listings = await Model.find({})
            .select("_id title description sourceUrl sourceDomain sourceName trade")
            .lean();

        const rejected = findNonWorkerProfiles(listings);
        const reasonById = {};
        for (const { listing, reason } of rejected) {
            reasonById[String(listing._id)] = REJECT_REASONS[reason] || REJECT_REASONS["not-worker"];
        }

        const removed = dryRun
            ? 0
            : await remove(rejected.map(({ listing }) => listing), {
                  reasonById,
                  removedBy: req.user?.email || "admin",
              });

        const bySite = {};
        for (const { listing } of rejected) {
            const site = listing.sourceName || listing.sourceDomain || "?";
            bySite[site] = (bySite[site] || 0) + 1;
        }

        return res.status(200).json({
            success: true,
            dryRun,
            checked: listings.length,
            found: rejected.length,
            removed,
            bySite,
            examples: rejected.slice(0, 10).map(({ listing, reason }) => ({
                title: listing.title,
                sourceUrl: listing.sourceUrl,
                sourceName: listing.sourceName || listing.sourceDomain,
                reason,
            })),
        });
    } catch (error) {
        console.error("[WorkerExternalProfiles] Cleanup failed:", error);
        return res.status(500).json({ success: false, message: "Could not clean up the profiles." });
    }
}

// POST /api/workers/external-profiles/refresh (admin)
export async function refreshExternalListings(req, res) {
    try {
        const summary = await runExternalListingsJob();
        return res.status(200).json({ success: true, message: "External profiles refreshed.", summary });
    } catch (error) {
        console.error("[WorkerExternalProfiles] Refresh failed:", error);
        return res.status(500).json({ success: false, message: "Failed to refresh the external profiles." });
    }
}
