// backend/apps/workers/controllers/workerSearchController.js
//
// GET /api/workers/search — one search across the Daily worker service
// (same idea as GET /api/vehicles/search and /api/property/search):
//   worker     worker profiles (one result per worker: the best matching trade offer)
//   material   material market (for sale / for rent)
//   wanted     wanted ads (people looking for material)
// Job requests are not public (only matching workers see them): not searched.
//
// Query (all optional):
//   services       comma list: worker, material, wanted (empty = all)
//   q              words (trade, specialty, name, title, brand...)
//   city           city name (accents / case ignored)
//   trade          trade id (workers only)
//   available      true: workers available now (workers only)
//   category       material category (material and wanted only)
//   mode           sale | rent (material: for sale / for rent; wanted: to buy / to rent)
//   maxPrice       MAD (worker price, sale or rent price, wanted budget)
//   sort           mixed (default: one of each kind in turn, newest first)
//                  | newest | priceAsc | priceDesc
//   page, limit    (limit max 48)
//
// -> { results, pagination, counts }
//   results: the same shape for every kind (card + map marker):
//   { kind, id, title, price, priceUnit, city, neighborhood, image, gender,
//     location, details, link, createdAt }
// Only workers can be on the map (workshop, or approximate area). No phone or email.

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerPortfolioItem from "../models/WorkerPortfolioItem.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import WorkerMaterialWanted from "../models/WorkerMaterialWanted.js";
import User from "../../main/models/User.js";
import { hideSuspended } from "../../main/services/accountStatus.js";
import { OTHER_TRADE, TRADE_IDS } from "../data/workerTrades.js";
import { isAvailableNow } from "../utils/workerValidation.js";
import { buildListQuery } from "./workerController.js";
import { marketFilter } from "./materialController.js";
import { wantedFilter } from "./materialWantedController.js";
import { mapPlace } from "./workerMapController.js";
import { recordSearch } from "./statsTrackingController.js";

export const SEARCH_KINDS = ["worker", "material", "wanted"];

const MAX_LIMIT = 48;
const MAX_MERGE = 240; // results read per kind to build one merged page

const clean = (value) => String(value ?? "").trim();
const isTrue = (value) => value === true || value === "true" || value === "1";

const number = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

/* --------------------------------------------------
   Reading the query
-------------------------------------------------- */

export function parseWorkerSearchQuery(query = {}) {
    const requested = clean(query.services)
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter((value) => SEARCH_KINDS.includes(value));
    const trade = clean(query.trade);

    return {
        services: requested.length ? [...new Set(requested)] : [...SEARCH_KINDS],
        q: clean(query.q).slice(0, 80),
        city: clean(query.city).slice(0, 60),
        trade: TRADE_IDS.has(trade) || trade === OTHER_TRADE ? trade : "",
        available: isTrue(query.available),
        category: clean(query.category).slice(0, 40),
        mode: ["sale", "rent"].includes(clean(query.mode)) ? clean(query.mode) : "",
        maxPrice: number(query.maxPrice),
        sort: ["newest", "priceAsc", "priceDesc"].includes(clean(query.sort)) ? clean(query.sort) : "mixed",
        page: Math.max(1, Number.parseInt(query.page, 10) || 1),
        limit: Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(query.limit, 10) || 12)),
    };
}

/**
 * Which kinds can match these criteria.
 *   trade / available      -> workers only
 *   material category      -> material and wanted ads only
 */
export function workerKindsFor(criteria) {
    const kinds = new Set(criteria.services);
    if (criteria.trade || criteria.available) {
        kinds.delete("material");
        kinds.delete("wanted");
    }
    if (criteria.category) kinds.delete("worker");
    return SEARCH_KINDS.filter((kind) => kinds.has(kind));
}

/* --------------------------------------------------
   One result shape for every kind
-------------------------------------------------- */

const timeOf = (value) => (value ? new Date(value).getTime() || 0 : 0);
const shortName = (firstName, lastName) => [firstName, lastName ? `${String(lastName).charAt(0)}.` : ""].filter(Boolean).join(" ");

export function workerResult(row, now = new Date()) {
    const offer = row.offers || {};
    const owner = Array.isArray(row.owner) ? row.owner[0] : row.owner;
    const cover = (Array.isArray(row.cover) ? row.cover[0] : row.cover)?.image || "";
    const place = mapPlace(row);
    return {
        kind: "worker",
        id: String(row._id),
        title: shortName(row.firstName, row.lastName),
        price: offer.price ?? null,
        priceUnit: offer.priceType || "",
        city: row.baseCity || "",
        neighborhood: "",
        image: cover || (row.hasWorkplace && row.workplace?.images?.[0]?.path) || owner?.profileImage || "",
        gender: row.gender || "",
        location: place?.location || null,
        details: {
            trade: offer.trade || "",
            customTrade: offer.customTrade || "",
            experienceYears: offer.experienceYears || 0,
            availableNow: isAvailableNow(row.availability, now),
            offersCount: row.offersCount || 1,
            negotiable: Boolean(offer.negotiable),
            place: place?.kind || "",
        },
        link: `/daily-worker/${row._id}${offer._id ? `?offer=${offer._id}` : ""}`,
        createdAt: offer.updatedAt || row.updatedAt || row.createdAt,
    };
}

export function materialResult(material, mode = "") {
    const sale = material.forSale?.enabled && material.forSale.price != null;
    const rent = material.forRent?.enabled && material.forRent.price != null;
    const useRent = mode === "rent" ? rent : !sale && rent;
    return {
        kind: "material",
        id: String(material._id),
        title: material.title,
        price: useRent ? material.forRent.price : sale ? material.forSale.price : null,
        priceUnit: useRent ? material.forRent.unit || "day" : material.quantity > 1 && material.priceFor !== "lot" ? "each" : "",
        city: material.city || "",
        neighborhood: material.neighborhood || "",
        image: material.images?.[0]?.path || "",
        gender: "",
        location: null,
        details: {
            category: material.category,
            customCategory: material.customCategory || "",
            condition: material.condition,
            forSale: Boolean(material.forSale?.enabled),
            forRent: Boolean(material.forRent?.enabled),
            brand: material.brand || "",
        },
        link: `/daily-worker/materials/${material._id}`,
        createdAt: material.createdAt,
    };
}

export function wantedResult(wanted) {
    return {
        kind: "wanted",
        id: String(wanted._id),
        title: wanted.title,
        price: wanted.budget ?? null,
        priceUnit: "budget",
        city: wanted.city || "",
        neighborhood: wanted.neighborhood || "",
        image: wanted.images?.[0]?.path || "",
        gender: "",
        location: null,
        details: {
            category: wanted.category,
            customCategory: wanted.customCategory || "",
            wantedKind: wanted.kind,
            quantity: wanted.quantity || 1,
        },
        link: `/daily-worker/materials/wanted/${wanted._id}`,
        createdAt: wanted.createdAt,
    };
}

/* --------------------------------------------------
   Reading each kind
-------------------------------------------------- */

const PRICE_SORT = { priceAsc: 1, priceDesc: -1 };

async function searchWorkers(criteria, now) {
    const { profile, offer } = buildListQuery(
        {
            q: criteria.q,
            city: criteria.city,
            trade: criteria.trade,
            available: criteria.available ? "true" : "",
            maxPrice: criteria.maxPrice ?? "",
        },
        now
    );
    const match = await hideSuspended(profile);
    const direction = PRICE_SORT[criteria.sort];

    const [result] = await WorkerProfile.aggregate([
        { $match: match },
        { $addFields: { offersCount: { $size: { $ifNull: ["$offers", []] } } } },
        { $unwind: "$offers" },
        ...(Object.keys(offer).length ? [{ $match: offer }] : []),
        // One result per worker: the matching offer (cheapest / most expensive first when sorting by price).
        { $sort: direction ? { "offers.price": direction, "offers.updatedAt": -1 } : { "offers.updatedAt": -1 } },
        { $group: { _id: "$_id", row: { $first: "$$ROOT" } } },
        { $replaceRoot: { newRoot: "$row" } },
        { $sort: { "offers.updatedAt": -1, _id: -1 } },
        {
            $facet: {
                items: [
                    { $limit: MAX_MERGE },
                    { $project: { searchText: 0, bio: 0 } },
                    {
                        $lookup: {
                            from: User.collection.name,
                            let: { ownerId: "$userId" },
                            pipeline: [{ $match: { $expr: { $eq: ["$_id", "$$ownerId"] } } }, { $project: { profileImage: 1 } }],
                            as: "owner",
                        },
                    },
                    {
                        $lookup: {
                            from: WorkerPortfolioItem.collection.name,
                            let: { ownerId: "$userId" },
                            pipeline: [
                                { $match: { $expr: { $eq: ["$userId", "$$ownerId"] }, type: "article", "images.0": { $exists: true } } },
                                { $sort: { createdAt: -1 } },
                                { $limit: 1 },
                                { $project: { _id: 0, image: { $arrayElemAt: ["$images.path", 0] } } },
                            ],
                            as: "cover",
                        },
                    },
                ],
                total: [{ $count: "count" }],
            },
        },
    ]);

    return { results: (result?.items || []).map((row) => workerResult(row, now)), total: result?.total?.[0]?.count || 0 };
}

async function searchMaterials(criteria) {
    const filter = await hideSuspended(
        marketFilter({ q: criteria.q, city: criteria.city, category: criteria.category, mode: criteria.mode, maxPrice: criteria.maxPrice ?? "" })
    );
    const [items, total] = await Promise.all([
        WorkerMaterial.find(filter).sort({ createdAt: -1 }).limit(MAX_MERGE).lean(),
        WorkerMaterial.countDocuments(filter),
    ]);
    return { results: items.map((item) => materialResult(item, criteria.mode)), total };
}

async function searchWanted(criteria, now) {
    const filter = wantedFilter({ q: criteria.q, city: criteria.city, category: criteria.category, kind: { sale: "buy", rent: "rent" }[criteria.mode] || "" }, now);
    if (criteria.maxPrice !== null) filter.budget = { $ne: null, $lte: criteria.maxPrice };
    const match = await hideSuspended(filter);
    const [items, total] = await Promise.all([
        WorkerMaterialWanted.find(match).sort({ createdAt: -1 }).limit(MAX_MERGE).lean(),
        WorkerMaterialWanted.countDocuments(match),
    ]);
    return { results: items.map(wantedResult), total };
}

/* --------------------------------------------------
   Merging
-------------------------------------------------- */

const byNewest = (a, b) => timeOf(b.createdAt) - timeOf(a.createdAt);

/** Results without a price go last whatever the direction. */
const byPrice = (direction) => (a, b) => {
    const aHas = a.price !== null && a.price !== undefined;
    const bHas = b.price !== null && b.price !== undefined;
    if (aHas !== bHas) return aHas ? -1 : 1;
    if (!aHas) return byNewest(a, b);
    return direction * (a.price - b.price) || byNewest(a, b);
};

/** mixed: one of each kind in turn (each kind newest first). */
export function mergeResults(lists, sort = "mixed") {
    if (sort === "mixed") {
        const queues = lists.map((list) => [...list].sort(byNewest));
        const merged = [];
        while (queues.some((queue) => queue.length)) {
            queues.forEach((queue) => {
                if (queue.length) merged.push(queue.shift());
            });
        }
        return merged;
    }
    const all = lists.flat();
    if (sort === "priceAsc") return all.sort(byPrice(1));
    if (sort === "priceDesc") return all.sort(byPrice(-1));
    return all.sort(byNewest);
}

const READERS = { worker: searchWorkers, material: searchMaterials, wanted: searchWanted };

export async function searchWorkerService(req, res) {
    try {
        const now = new Date();
        const criteria = parseWorkerSearchQuery(req.query);
        const kinds = workerKindsFor(criteria);

        const found = await Promise.all(kinds.map((kind) => READERS[kind](criteria, now)));
        const counts = Object.fromEntries(SEARCH_KINDS.map((kind) => [kind, 0]));
        kinds.forEach((kind, index) => {
            counts[kind] = found[index].total;
        });

        const merged = mergeResults(
            found.map((item) => item.results),
            criteria.sort
        );
        // Totals count every match; pages go as far as the merged results.
        const total = Math.min(
            kinds.reduce((sum, kind) => sum + counts[kind], 0),
            merged.length
        );
        const start = (criteria.page - 1) * criteria.limit;

        // What clients look for (trade, city) and whether they found a worker.
        if (kinds.includes("worker")) recordSearch(req, { trade: criteria.trade, city: criteria.city, results: counts.worker });

        return res.status(200).json({
            success: true,
            results: merged.slice(start, start + criteria.limit),
            pagination: { page: criteria.page, limit: criteria.limit, total, totalPages: Math.max(1, Math.ceil(total / criteria.limit)) },
            counts,
        });
    } catch (error) {
        console.error("[Workers] Search error:", error);
        return res.status(500).json({ success: false, message: "Search failed. Please try again." });
    }
}
