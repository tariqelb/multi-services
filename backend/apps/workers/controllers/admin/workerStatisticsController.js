// backend/apps/workers/controllers/admin/workerStatisticsController.js
//
// Daily worker › Statistics (admin), one endpoint per tab, all with ?range=7d|30d|90d|...|all:
//   GET /api/workers/admin/statistics/overview
//   GET /api/workers/admin/statistics/activity          profiles, material, job requests, portfolio, reviews
//   GET /api/workers/admin/statistics/demand            what clients look for (trades, cities) vs workers offering it
//   GET /api/workers/admin/statistics/market            material market: listings, requests, wanted ads, offers
//   GET /api/workers/admin/statistics/views             ?type=all|worker|material|wanted
//   GET /api/workers/admin/statistics/external-clicks   profiles of other websites opened
//   GET /api/workers/admin/statistics/contacts          call / WhatsApp buttons
//   GET /api/workers/admin/statistics/saved             profiles saved for later (most saved, by trade, by city)
// Views, searches, contacts and external clicks come from WorkerStatEvent;
// the rest from the profiles, job requests, material, portfolio and reviews.

import User from "../../../main/models/User.js";
import WorkerProfile from "../../models/WorkerProfile.js";
import WorkerJobRequest from "../../models/WorkerJobRequest.js";
import WorkerJobResponse from "../../models/WorkerJobResponse.js";
import WorkerMaterial from "../../models/WorkerMaterial.js";
import WorkerMaterialRequest from "../../models/WorkerMaterialRequest.js";
import WorkerMaterialWanted from "../../models/WorkerMaterialWanted.js";
import WorkerMaterialOffer from "../../models/WorkerMaterialOffer.js";
import WorkerPortfolioItem from "../../models/WorkerPortfolioItem.js";
import { scopedReviews } from "../../../main/services/reviews/reviewCore.js";
import WorkerExternalProfile from "../../models/WorkerExternalProfile.js";
import WorkerStatEvent from "../../models/WorkerStatEvent.js";
import WorkerSaved from "../../models/WorkerSaved.js";
import { savedStatistics } from "../../../main/utils/savedStats.js";

import { bucketExpression, changeFor, currentMatch, fillHours, getRangeWindow, hourExpression, rate, round } from "../../../main/utils/analytics.js";
import { countPair, countUnique, mergeTrends, topArrayValues, topValues, trendRows, uniquePair } from "../../../main/utils/statsKit.js";

const handle = (name, compute) => async (req, res) => {
    try {
        const window = getRangeWindow(req.query.range);
        const data = await compute(window, req.query);
        if (data?.error) return res.status(400).json({ success: false, message: data.error });
        return res.status(200).json({ success: true, range: window.range, ...data });
    } catch (error) {
        console.error(`[WorkerStatistics] ${name}`, error);
        return res.status(500).json({ success: false, message: "Failed to retrieve the daily worker statistics." });
    }
};

const sumPairs = (window, ...pairs) => {
    const value = pairs.reduce((sum, pair) => sum + (pair.value || 0), 0);
    const previous = pairs.reduce((sum, pair) => sum + (pair.previous || 0), 0);
    return { value, previous, change: changeFor(window, value, previous) };
};

const eventMatch = (window, kind, extra = {}) => currentMatch(window, "createdAt", { kind, ...extra });
const notEmpty = (field) => ({ [field]: { $nin: [null, ""] } });

/** Worker available now: not busy, or busy until a date already passed. */
export const availableNowMatch = (now = new Date()) => ({
    status: "active",
    $or: [{ "availability.status": { $ne: "busy" } }, { "availability.busyUntil": { $lte: now } }],
});

/** Inventory of the service right now. */
const inventory = (now = new Date()) =>
    Promise.all([
        WorkerProfile.countDocuments({ status: "active" }),
        WorkerProfile.countDocuments(availableNowMatch(now)),
        WorkerMaterial.countDocuments({ status: "available" }),
        WorkerMaterialWanted.countDocuments({ status: "open" }),
        WorkerExternalProfile.countDocuments({ status: "active" }),
        WorkerJobRequest.countDocuments({ status: "open" }),
    ]).then(([workers, availableNow, materials, wanted, external, openJobs]) => ({ workers, availableNow, materials, wanted, external, openJobs }));

/* ---------------------------------------------------------------- overview */

export const getWorkerOverview = handle("overview", async (window) => {
    const [
        visitors,
        views,
        contacts,
        externalClicks,
        searches,
        unmetSearches,
        newWorkers,
        newJobs,
        newResponses,
        newMaterials,
        newWanted,
        newReviews,
        viewers,
        contacters,
        stock,
        trendViews,
        trendContacts,
        trendExternal,
        trendSearches,
        contactChannels,
        saves,
    ] = await Promise.all([
        uniquePair(WorkerStatEvent, window, "createdAt", "$visitorKey"),
        countPair(WorkerStatEvent, window, "createdAt", { kind: "view" }),
        countPair(WorkerStatEvent, window, "createdAt", { kind: "contact" }),
        countPair(WorkerStatEvent, window, "createdAt", { kind: "external" }),
        countPair(WorkerStatEvent, window, "createdAt", { kind: "search" }),
        WorkerStatEvent.countDocuments(eventMatch(window, "search", { results: 0 })),
        countPair(WorkerProfile, window, "createdAt"),
        countPair(WorkerJobRequest, window, "createdAt"),
        countPair(WorkerJobResponse, window, "createdAt", { decision: "interested" }),
        countPair(WorkerMaterial, window, "createdAt"),
        countPair(WorkerMaterialWanted, window, "createdAt"),
        countPair(scopedReviews("workers"), window, "createdAt"),
        countUnique(WorkerStatEvent, eventMatch(window, "view"), "$visitorKey"),
        countUnique(WorkerStatEvent, eventMatch(window, "contact"), "$visitorKey"),
        inventory(),
        trendRows(WorkerStatEvent, eventMatch(window, "view"), "createdAt", window.unit, "views"),
        trendRows(WorkerStatEvent, eventMatch(window, "contact"), "createdAt", window.unit, "contacts"),
        trendRows(WorkerStatEvent, eventMatch(window, "external"), "createdAt", window.unit, "externalClicks"),
        trendRows(WorkerStatEvent, eventMatch(window, "search"), "createdAt", window.unit, "searches"),
        topValues(WorkerStatEvent, eventMatch(window, "contact"), "channel"),
        countPair(WorkerSaved, window, "createdAt"),
    ]);

    const funnelSteps = [
        { key: "visitors", value: visitors.value },
        { key: "viewers", value: viewers },
        { key: "contacters", value: contacters },
    ];

    return {
        kpis: {
            uniqueVisitors: visitors,
            views,
            contacts,
            externalClicks,
            searches,
            newWorkers,
            newJobs,
            newResponses,
            newPublications: sumPairs(window, newMaterials, newWanted),
            newReviews,
            saves,
        },
        ratios: {
            contactRate: rate(contacts.value, views.value),
            viewsPerVisitor: viewers ? round(views.value / viewers, 2) : 0,
            unmetSearchRate: rate(unmetSearches, searches.value),
            responsesPerJob: newJobs.value ? round(newResponses.value / newJobs.value, 1) : 0,
            availableNowRate: rate(stock.availableNow, stock.workers),
        },
        newByType: [
            { name: "workers", value: newWorkers.value },
            { name: "materials", value: newMaterials.value },
            { name: "wanted", value: newWanted.value },
            { name: "jobs", value: newJobs.value },
        ],
        inventory: [
            { name: "workers", value: stock.workers },
            { name: "materials", value: stock.materials },
            { name: "wanted", value: stock.wanted },
            { name: "external", value: stock.external },
        ],
        stock,
        contactChannels,
        funnel: funnelSteps.map((step, index) => ({
            ...step,
            rateFromTop: rate(step.value, funnelSteps[0].value),
            rateFromPrevious: index ? rate(step.value, funnelSteps[index - 1].value) : 100,
        })),
        trend: mergeTrends([trendViews, trendContacts, trendExternal, trendSearches], window, { views: 0, contacts: 0, externalClicks: 0, searches: 0 }),
    };
});

/* ---------------------------------------------------------------- activity */

const nameOf = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.email || "—";

/** Users who published the most (worker profile, material, wanted ads, job requests). */
async function topPublishers(window, limit = 8) {
    const stages = [{ $match: currentMatch(window, "createdAt") }, { $group: { _id: "$userId", listings: { $sum: 1 } } }];
    const rows = (
        await Promise.all([WorkerProfile.aggregate(stages), WorkerMaterial.aggregate(stages), WorkerMaterialWanted.aggregate(stages), WorkerJobRequest.aggregate(stages)])
    ).flat();
    const totals = new Map();
    for (const row of rows) if (row._id) totals.set(String(row._id), (totals.get(String(row._id)) || 0) + row.listings);
    const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
    const users = await User.find({ _id: { $in: top.map(([id]) => id) } }).select("firstName lastName email").lean();
    const byId = new Map(users.map((user) => [String(user._id), user]));
    return top.map(([id, listings]) => ({ id, name: nameOf(byId.get(id)), email: byId.get(id)?.email || "", listings }));
}

/** Job requests of the window with at least one worker interested. */
async function answeredJobs(window) {
    const jobIds = await WorkerJobRequest.distinct("_id", currentMatch(window, "createdAt"));
    if (!jobIds.length) return { jobs: 0, answered: 0 };
    const answered = await WorkerJobResponse.distinct("requestId", { requestId: { $in: jobIds }, decision: "interested" });
    return { jobs: jobIds.length, answered: answered.length };
}

export const getWorkerActivity = handle("activity", async (window) => {
    const current = (base = {}) => currentMatch(window, "createdAt", base);
    const [
        newWorkers,
        newMaterials,
        newWanted,
        requests,
        replies,
        articles,
        videos,
        reviews,
        answered,
        portfolioAuthors,
        ratingRow,
        requestCities,
        requestTrades,
        workerTrades,
        materialCategories,
        publishers,
        stock,
        trendWorkers,
        trendMaterials,
        trendWanted,
        trendRequests,
        trendReplies,
        trendPortfolio,
    ] = await Promise.all([
        countPair(WorkerProfile, window, "createdAt"),
        countPair(WorkerMaterial, window, "createdAt"),
        countPair(WorkerMaterialWanted, window, "createdAt"),
        countPair(WorkerJobRequest, window, "createdAt"),
        countPair(WorkerJobResponse, window, "createdAt", { decision: "interested" }),
        countPair(WorkerPortfolioItem, window, "createdAt", { type: "article" }),
        countPair(WorkerPortfolioItem, window, "createdAt", { type: "video" }),
        countPair(scopedReviews("workers"), window, "createdAt"),
        answeredJobs(window),
        countUnique(WorkerPortfolioItem, current(), "$userId"),
        scopedReviews("workers").aggregate([{ $match: current() }, { $group: { _id: null, average: { $avg: "$rating" } } }]),
        topValues(WorkerJobRequest, { ...current(), ...notEmpty("city") }, "city"),
        topValues(WorkerJobRequest, { ...current(), ...notEmpty("trade") }, "trade"),
        topArrayValues(WorkerProfile, current(), "trades"),
        topValues(WorkerMaterial, { ...current(), ...notEmpty("category") }, "category"),
        topPublishers(window),
        inventory(),
        trendRows(WorkerProfile, current(), "createdAt", window.unit, "workers"),
        trendRows(WorkerMaterial, current(), "createdAt", window.unit, "materials"),
        trendRows(WorkerMaterialWanted, current(), "createdAt", window.unit, "wanted"),
        trendRows(WorkerJobRequest, current(), "createdAt", window.unit, "requests"),
        trendRows(WorkerJobResponse, current({ decision: "interested" }), "createdAt", window.unit, "replies"),
        trendRows(WorkerPortfolioItem, current(), "createdAt", window.unit, "portfolio"),
    ]);

    return {
        kpis: { newWorkers, newMaterials, newWanted, requests, replies, articles, videos, reviews },
        ratios: {
            answeredRequestRate: rate(answered.answered, answered.jobs),
            repliesPerRequest: answered.jobs ? round(replies.value / answered.jobs, 1) : 0,
            averageRating: ratingRow[0] ? round(ratingRow[0].average, 1) : 0,
            portfolioAuthors,
        },
        inventory: [
            { name: "workers", value: stock.workers },
            { name: "materials", value: stock.materials },
            { name: "wanted", value: stock.wanted },
        ],
        requestCities,
        // Shown as "requests by trade" (ActivityPanel calls it requestTransactions).
        requestTransactions: requestTrades,
        publishers,
        extra: [
            { key: "workerTrades", title: "New worker profiles by trade", rows: workerTrades },
            { key: "materialCategories", title: "New material by category", rows: materialCategories },
        ],
        listingTrend: mergeTrends([trendWorkers, trendMaterials, trendWanted], window, { workers: 0, materials: 0, wanted: 0 }),
        communityTrend: mergeTrends([trendRequests, trendReplies, trendPortfolio], window, { requests: 0, replies: 0, portfolio: 0 }),
    };
});

/* ------------------------------------------------------------ trade demand */

/** Active workers per trade / per city (supply). */
const workersByTrade = () =>
    WorkerProfile.aggregate([{ $match: { status: "active" } }, { $unwind: "$trades" }, { $group: { _id: "$trades", count: { $sum: 1 } } }]);
const workersByCity = () =>
    WorkerProfile.aggregate([
        { $match: { status: "active" } },
        { $project: { places: { $setUnion: [[{ $ifNull: ["$baseCity", ""] }], { $ifNull: ["$cities", []] }] } } },
        { $unwind: "$places" },
        { $match: { places: { $ne: "" } } },
        { $group: { _id: "$places", count: { $sum: 1 } } },
    ]);

/**
 * Demand vs supply rows: searches + job requests of the window compared with
 * the active workers. Exported for tests.
 *   demand: [{ _id, searches, unmet }], jobs: [{ _id, count }], supply: [{ _id, count }]
 */
export function demandRows(demand = [], jobs = [], supply = [], limit = 15) {
    const rows = new Map();
    const entry = (key) => {
        if (!rows.has(key)) rows.set(key, { name: key, searches: 0, unmet: 0, jobs: 0, workers: 0 });
        return rows.get(key);
    };
    for (const row of demand) if (row._id) Object.assign(entry(row._id), { searches: row.searches || 0, unmet: row.unmet || 0 });
    for (const row of jobs) if (row._id) entry(row._id).jobs = row.count || 0;
    const supplyBy = new Map(supply.filter((row) => row._id).map((row) => [String(row._id).toLowerCase(), row.count]));
    return [...rows.values()]
        .map((row) => {
            const workers = supplyBy.get(String(row.name).toLowerCase()) || 0;
            const asked = row.searches + row.jobs;
            return {
                ...row,
                workers,
                demandPerWorker: workers ? round(asked / workers, 2) : null,
                unmetRate: rate(row.unmet, row.searches),
                // Nobody offers it, or 1 search in 5 (or more) finds nobody.
                underserved: workers === 0 || (row.searches >= 5 && row.unmet / row.searches >= 0.2),
            };
        })
        .filter((row) => row.searches + row.jobs > 0)
        .sort((a, b) => b.searches + b.jobs - (a.searches + a.jobs))
        .slice(0, limit);
}

const searchGroups = (match, field) =>
    WorkerStatEvent.aggregate([
        { $match: { ...match, ...notEmpty(field) } },
        { $group: { _id: `$${field}`, searches: { $sum: 1 }, unmet: { $sum: { $cond: [{ $eq: ["$results", 0] }, 1, 0] } } } },
    ]);
const jobGroups = (match, field) =>
    WorkerJobRequest.aggregate([{ $match: { ...match, ...notEmpty(field) } }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);

/** Hours between a job request and the first worker interested (average, median). */
async function firstResponseHours(window) {
    const jobs = await WorkerJobRequest.find(currentMatch(window, "createdAt")).select("_id createdAt status").lean();
    if (!jobs.length) return { average: 0, median: 0, outcomes: [] };
    const firsts = await WorkerJobResponse.aggregate([
        { $match: { requestId: { $in: jobs.map((job) => job._id) }, decision: "interested" } },
        { $group: { _id: "$requestId", first: { $min: "$createdAt" } } },
    ]);
    const createdAt = new Map(jobs.map((job) => [String(job._id), new Date(job.createdAt).getTime()]));
    const hours = firsts
        .map((row) => (new Date(row.first).getTime() - (createdAt.get(String(row._id)) || 0)) / 3_600_000)
        .filter((value) => value >= 0)
        .sort((a, b) => a - b);
    const outcomes = new Map();
    for (const job of jobs) outcomes.set(job.status, (outcomes.get(job.status) || 0) + 1);
    return {
        average: hours.length ? round(hours.reduce((sum, value) => sum + value, 0) / hours.length, 1) : 0,
        median: hours.length ? round(hours[Math.floor(hours.length / 2)], 1) : 0,
        outcomes: [...outcomes.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    };
}

export const getWorkerDemand = handle("demand", async (window) => {
    const searchMatch = eventMatch(window, "search");
    const jobMatch = currentMatch(window, "createdAt");
    const [
        searches,
        unmet,
        searchers,
        jobs,
        alertWorkers,
        stock,
        tradeSearches,
        citySearches,
        tradeJobs,
        cityJobs,
        tradeSupply,
        citySupply,
        unmetCombos,
        responseTimes,
        trendSearches,
        trendUnmet,
        trendJobs,
    ] = await Promise.all([
        countPair(WorkerStatEvent, window, "createdAt", { kind: "search" }),
        countPair(WorkerStatEvent, window, "createdAt", { kind: "search", results: 0 }),
        countUnique(WorkerStatEvent, searchMatch, "$visitorKey"),
        countPair(WorkerJobRequest, window, "createdAt"),
        WorkerProfile.countDocuments({ status: "active", "jobAlerts.enabled": { $ne: false } }),
        inventory(),
        searchGroups(searchMatch, "trade"),
        searchGroups(searchMatch, "city"),
        jobGroups(jobMatch, "trade"),
        jobGroups(jobMatch, "city"),
        workersByTrade(),
        workersByCity(),
        WorkerStatEvent.aggregate([
            { $match: { ...searchMatch, results: 0 } },
            { $group: { _id: { trade: "$trade", city: "$city" }, count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 12 },
            { $project: { _id: 0, trade: "$_id.trade", city: "$_id.city", count: 1 } },
        ]),
        firstResponseHours(window),
        trendRows(WorkerStatEvent, searchMatch, "createdAt", window.unit, "searches"),
        trendRows(WorkerStatEvent, { ...searchMatch, results: 0 }, "createdAt", window.unit, "unmet"),
        trendRows(WorkerJobRequest, jobMatch, "createdAt", window.unit, "jobs"),
    ]);

    const trades = demandRows(tradeSearches, tradeJobs, tradeSupply);
    const cities = demandRows(citySearches, cityJobs, citySupply);

    return {
        summary: {
            searches,
            unmet,
            unmetRate: rate(unmet.value, searches.value),
            searchers,
            jobs,
            workers: stock.workers,
            availableNow: stock.availableNow,
            alertWorkers,
            openJobs: stock.openJobs,
            // Trades / cities nobody offers, or where 1 search in 5 finds nobody.
            underservedTrades: trades.filter((row) => row.underserved).length,
            underservedCities: cities.filter((row) => row.underserved).length,
            averageFirstResponseHours: responseTimes.average,
            medianFirstResponseHours: responseTimes.median,
        },
        trades,
        cities,
        unmetCombos,
        jobOutcomes: responseTimes.outcomes,
        trend: mergeTrends([trendSearches, trendUnmet, trendJobs], window, { searches: 0, unmet: 0, jobs: 0 }),
    };
});

/* ---------------------------------------------------------- material market */

export const getWorkerMarket = handle("market", async (window) => {
    const current = (base = {}) => currentMatch(window, "createdAt", base);
    const [
        materials,
        forSale,
        forRent,
        requests,
        acceptedRequests,
        wanted,
        offers,
        acceptedOffers,
        stock,
        materialCategories,
        wantedCategories,
        materialCities,
        requestKinds,
        availableByCategory,
        openWantedByCategory,
        mostRequested,
        trendMaterials,
        trendWanted,
        trendRequests,
        trendOffers,
    ] = await Promise.all([
        countPair(WorkerMaterial, window, "createdAt"),
        WorkerMaterial.countDocuments(current({ "forSale.enabled": true })),
        WorkerMaterial.countDocuments(current({ "forRent.enabled": true })),
        countPair(WorkerMaterialRequest, window, "createdAt"),
        WorkerMaterialRequest.countDocuments(current({ status: "accepted" })),
        countPair(WorkerMaterialWanted, window, "createdAt"),
        countPair(WorkerMaterialOffer, window, "createdAt"),
        WorkerMaterialOffer.countDocuments(current({ status: "accepted" })),
        inventory(),
        topValues(WorkerMaterial, { ...current(), ...notEmpty("category") }, "category"),
        topValues(WorkerMaterialWanted, { ...current(), ...notEmpty("category") }, "category"),
        topValues(WorkerMaterial, { ...current(), ...notEmpty("city") }, "city"),
        topValues(WorkerMaterialRequest, current(), "kind"),
        topValues(WorkerMaterial, { status: "available", ...notEmpty("category") }, "category", 20),
        topValues(WorkerMaterialWanted, { status: "open", ...notEmpty("category") }, "category", 20),
        WorkerMaterialRequest.aggregate([
            { $match: current() },
            { $group: { _id: "$materialId", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 8 },
        ]),
        trendRows(WorkerMaterial, current(), "createdAt", window.unit, "materials"),
        trendRows(WorkerMaterialWanted, current(), "createdAt", window.unit, "wanted"),
        trendRows(WorkerMaterialRequest, current(), "createdAt", window.unit, "requests"),
        trendRows(WorkerMaterialOffer, current(), "createdAt", window.unit, "offers"),
    ]);

    // Open wanted ads per category compared with the material available.
    const available = new Map(availableByCategory.map((row) => [row.name, row.count]));
    const categoryBalance = openWantedByCategory.map((row) => ({
        name: row.name,
        wanted: row.count,
        available: available.get(row.name) || 0,
    }));

    const items = await WorkerMaterial.find({ _id: { $in: mostRequested.map((row) => row._id) } })
        .select("title category city")
        .lean();
    const byId = new Map(items.map((item) => [String(item._id), item]));

    return {
        summary: {
            materials,
            forSale,
            forRent,
            requests,
            acceptedRate: rate(acceptedRequests, requests.value),
            wanted,
            offers,
            offersAcceptedRate: rate(acceptedOffers, offers.value),
            offersPerWanted: wanted.value ? round(offers.value / wanted.value, 1) : 0,
            availableNow: stock.materials,
            openWanted: stock.wanted,
        },
        materialCategories,
        wantedCategories,
        materialCities,
        requestKinds,
        categoryBalance,
        mostRequested: mostRequested
            .filter((row) => byId.has(String(row._id)))
            .map((row) => {
                const item = byId.get(String(row._id));
                return { id: String(row._id), title: item.title, category: item.category, city: item.city, count: row.count, link: `/daily-worker/materials/${row._id}` };
            }),
        trend: mergeTrends([trendMaterials, trendWanted, trendRequests, trendOffers], window, { materials: 0, wanted: 0, requests: 0, offers: 0 }),
    };
});

/* ---------------------------------------------- views / external / contacts */

const LINKS = {
    worker: (id) => `/daily-worker/${id}`,
    material: (id) => `/daily-worker/materials/${id}`,
    wanted: (id) => `/daily-worker/materials/wanted/${id}`,
};

const topItems = (match, limit = 8) =>
    WorkerStatEvent.aggregate([
        { $match: match },
        {
            $group: {
                _id: "$itemId",
                title: { $last: "$title" },
                itemType: { $last: "$itemType" },
                trade: { $last: "$trade" },
                city: { $last: "$city" },
                sourceDomain: { $last: "$sourceDomain" },
                count: { $sum: 1 },
                visitors: { $addToSet: "$visitorKey" },
            },
        },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $project: { _id: 0, id: "$_id", title: 1, itemType: 1, trade: 1, city: 1, sourceDomain: 1, count: 1, unique: { $size: "$visitors" } } },
    ]);

const ITEM_FILTERS = { all: {}, worker: { itemType: "worker" }, material: { itemType: "material" }, wanted: { itemType: "wanted" } };

async function eventTab(window, kind, base = {}) {
    const match = eventMatch(window, kind, base);
    const [total, visitors, items, trend, hours, trades, cities, categories, top, sources, channels, itemTypes] = await Promise.all([
        countPair(WorkerStatEvent, window, "createdAt", { kind, ...base }),
        uniquePair(WorkerStatEvent, window, "createdAt", "$visitorKey", { kind, ...base }),
        countUnique(WorkerStatEvent, match, "$itemId"),
        WorkerStatEvent.aggregate([
            { $match: match },
            { $group: { _id: bucketExpression("$createdAt", window.unit), count: { $sum: 1 }, visitors: { $addToSet: "$visitorKey" } } },
            { $project: { _id: 0, date: "$_id", count: 1, unique: { $size: "$visitors" } } },
        ]),
        WorkerStatEvent.aggregate([
            { $match: match },
            { $group: { _id: hourExpression("$createdAt"), count: { $sum: 1 } } },
            { $project: { _id: 0, hour: "$_id", count: 1 } },
        ]),
        topValues(WorkerStatEvent, { ...match, ...notEmpty("trade") }, "trade"),
        topValues(WorkerStatEvent, { ...match, ...notEmpty("city") }, "city"),
        topValues(WorkerStatEvent, { ...match, ...notEmpty("category") }, "category"),
        topItems(match),
        topValues(WorkerStatEvent, { ...match, ...notEmpty("sourceDomain") }, "sourceDomain"),
        topValues(WorkerStatEvent, { ...match, ...notEmpty("channel") }, "channel"),
        topValues(WorkerStatEvent, match, "itemType"),
    ]);

    return {
        summary: { total, uniqueVisitors: visitors, items, perVisitor: visitors.value ? round(total.value / visitors.value, 2) : 0 },
        trend: mergeTrends([trend], window, { count: 0, unique: 0 }),
        hourly: fillHours(hours, "count"),
        trades,
        cities,
        categories,
        itemTypes,
        sources,
        channels,
        topItems: top.map((row) => ({ ...row, link: LINKS[row.itemType]?.(row.id) || "" })),
    };
}

export const getWorkerViews = handle("views", async (window, query) => {
    const filter = ITEM_FILTERS[query.type || "all"];
    if (!filter) return { error: "Invalid type." };
    const data = await eventTab(window, "view", filter);
    const contacts = await WorkerStatEvent.countDocuments(eventMatch(window, "contact", filter));
    return { ...data, contactRate: rate(contacts, data.summary.total.value) };
});

export const getWorkerExternalClicks = handle("external-clicks", (window) => eventTab(window, "external"));

export const getWorkerContacts = handle("contacts", async (window) => {
    const data = await eventTab(window, "contact");
    const views = await WorkerStatEvent.countDocuments(eventMatch(window, "view"));
    return { ...data, contactRate: rate(data.summary.total.value, views) };
});

/* ---------------------------------------------------------------- saved profiles */

/** Profiles saved for later: how many, by whom, the most saved workers, by trade and by city. */
export const getWorkerSaved = handle("saved", async (window) => {
    const stats = await savedStatistics({ Model: WorkerSaved, itemField: "workerId", window });
    const match = currentMatch(window, "createdAt");
    const [profiles, byProfile] = await Promise.all([
        WorkerProfile.find({ _id: { $in: stats.topRows.map((row) => row._id) } }).select("firstName lastName baseCity offers.trade offers.customTrade status").lean(),
        // Saves of the period with the saved profile's main trade and city.
        WorkerSaved.aggregate([
            { $match: match },
            { $lookup: { from: WorkerProfile.collection.name, localField: "workerId", foreignField: "_id", as: "profile" } },
            { $unwind: "$profile" },
            { $project: { profile: { baseCity: "$profile.baseCity", trade: { $arrayElemAt: ["$profile.offers.trade", 0] } } } },
            { $facet: {
                byTrade: [{ $group: { _id: "$profile.trade", value: { $sum: 1 } } }, { $sort: { value: -1 } }, { $limit: 10 }],
                byCity: [{ $group: { _id: "$profile.baseCity", value: { $sum: 1 } } }, { $sort: { value: -1 } }, { $limit: 10 }],
            } },
        ]),
    ]);
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    const facets = byProfile[0] || { byTrade: [], byCity: [] };
    return {
        kpis: { saves: stats.saves },
        summary: { savers: stats.savers, profilesSaved: stats.itemsSaved, totalNow: stats.totalNow, savesPerSaver: stats.savers ? round(stats.saves.value / stats.savers, 1) : 0 },
        trend: mergeTrends([stats.trend], window, { saves: 0 }),
        mostSaved: stats.topRows.map((row) => {
            const profile = profileOf.get(String(row._id));
            return {
                id: String(row._id),
                name: profile ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") : "—",
                trade: profile?.offers?.[0]?.trade || "",
                customTrade: profile?.offers?.[0]?.customTrade || "",
                city: profile?.baseCity || "",
                active: profile?.status === "active",
                saves: row.saves,
                savers: row.savers,
                link: `/daily-worker/${row._id}`,
            };
        }),
        byTrade: facets.byTrade.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value })),
        byCity: facets.byCity.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value })),
    };
});
