// backend/apps/transporter/services/transporterStatistics.js
//
// Statistics of the Transporter service, by tab (like the other services):
//   overview      KPIs, requests / jobs / unmet over time, from request to delivery, how requests end
//   demand        what clients move, cities, city to city routes, sizes, hours
//   prices        accepted prices (inside the city, city to city), by category, gap between offers
//   transporters  new profiles, vehicles, capacity, services, most active, saved

import TransporterProfile from "../models/TransporterProfile.js";
import { scopedReviews } from "../../main/services/reviews/reviewCore.js";
import TransporterSaved from "../models/TransporterSaved.js";
import TransportMessage from "../models/TransportMessage.js";
import TransportOffer from "../models/TransportOffer.js";
import TransportRequest from "../models/TransportRequest.js";
import { savedStatistics } from "../../main/utils/savedStats.js";
import { bucketExpression, currentMatch, fillHours, hourExpression, rate, round } from "../../main/utils/analytics.js";
import { countPair, mergeTrends } from "../../main/utils/statsKit.js";
import { LIMITS } from "../utils/transportOptions.js";

export const TRANSPORTER_STAT_SECTIONS = ["overview", "demand", "prices", "transporters"];

const inPeriod = (window, base = {}) => currentMatch(window, "createdAt", base);
const trendOf = (match, key, unit, Model = TransportRequest) =>
    Model.aggregate([{ $match: match }, { $group: { _id: bucketExpression("$createdAt", unit), [key]: { $sum: 1 } } }, { $project: { _id: 0, date: "$_id", [key]: 1 } }]);
const cityKey = (field) => ({ $toLower: { $trim: { input: { $ifNull: [field, ""] } } } });
const fullName = (profile) => (profile ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") : "—");
const named = (rows = []) => rows.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value }));

export async function transporterOverview(window, now = new Date()) {
    const fresh = new Date(now.getTime() - LIMITS.availableStaleHours * 3600000);
    const [requests, accepted, delivered, expired, cancelled, noTransporter, offers, newTransporters, messages, saves, reviews] = await Promise.all([
        countPair(TransportRequest, window, "createdAt"),
        countPair(TransportRequest, window, "createdAt", { status: "accepted" }),
        countPair(TransportRequest, window, "createdAt", { jobStatus: "delivered" }),
        countPair(TransportRequest, window, "createdAt", { status: "expired" }),
        countPair(TransportRequest, window, "createdAt", { status: "cancelled" }),
        countPair(TransportRequest, window, "createdAt", { notifiedTransporters: { $size: 0 } }),
        countPair(TransportOffer, window, "createdAt"),
        countPair(TransporterProfile, window, "createdAt"),
        countPair(TransportMessage, window, "createdAt"),
        countPair(TransporterSaved, window, "createdAt"),
        countPair(scopedReviews("transporter", {}), window, "createdAt"),
    ]);
    const [trend, stock, revenue] = await Promise.all([
        Promise.all([
            trendOf(inPeriod(window), "requests", window.unit),
            trendOf(inPeriod(window, { jobStatus: "delivered" }), "delivered", window.unit),
            trendOf(inPeriod(window, { status: "expired" }), "unmet", window.unit),
            trendOf(inPeriod(window), "offers", window.unit, TransportOffer),
        ]),
        Promise.all([
            TransporterProfile.countDocuments({ status: "active" }),
            TransporterProfile.countDocuments({ status: "active", available: true, availableAt: { $gte: fresh } }),
            TransporterProfile.countDocuments({ status: "blocked" }),
        ]),
        TransportRequest.aggregate([{ $match: inPeriod(window, { jobStatus: "delivered" }) }, { $group: { _id: null, total: { $sum: { $ifNull: ["$price", 0] } } } }]),
    ]);
    return {
        kpis: { requests, accepted, delivered, unmet: expired, cancelled, noTransporter, offers, newTransporters, messages, saves, reviews },
        ratios: {
            acceptRate: rate(accepted.value, requests.value),
            deliveredRate: rate(delivered.value, requests.value),
            unmetRate: rate(expired.value, requests.value),
            noTransporterRate: rate(noTransporter.value, requests.value),
            offersPerRequest: requests.value ? round(offers.value / requests.value, 1) : 0,
        },
        stock: { transporters: stock[0], availableNow: stock[1], blocked: stock[2], deliveredValue: revenue[0]?.total || 0 },
        trend: mergeTrends(trend, window, { requests: 0, delivered: 0, unmet: 0, offers: 0 }),
        funnel: [
            { name: "requests", value: requests.value },
            { name: "accepted", value: accepted.value },
            { name: "delivered", value: delivered.value },
        ],
        status: [
            { name: "delivered", value: delivered.value },
            { name: "acceptedNotFinished", value: Math.max(0, accepted.value - delivered.value) },
            { name: "expired", value: expired.value },
            { name: "cancelled", value: cancelled.value },
        ],
    };
}

export async function transporterDemand(window) {
    const [categories, cities, routes, sizes, kinds, hours, whenRows, weights] = await Promise.all([
        TransportRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$category", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        TransportRequest.aggregate([
            { $match: inPeriod(window) },
            {
                $group: {
                    _id: cityKey("$pickup.city"),
                    city: { $first: "$pickup.city" },
                    requests: { $sum: 1 },
                    accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
                    unmet: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
                    noTransporter: { $sum: { $cond: [{ $eq: [{ $size: { $ifNull: ["$notifiedTransporters", []] } }, 0] }, 1, 0] } },
                },
            },
            { $sort: { requests: -1 } },
            { $limit: 20 },
        ]),
        TransportRequest.aggregate([
            { $match: inPeriod(window, { kind: "intercity" }) },
            { $group: { _id: { from: "$pickup.city", to: "$destination.city" }, count: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
        ]),
        TransportRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$loadSize", value: { $sum: 1 } } }]),
        TransportRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$kind", value: { $sum: 1 } } }]),
        TransportRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: hourExpression("$createdAt"), count: { $sum: 1 } } }, { $project: { _id: 0, hour: "$_id", count: 1 } }]),
        TransportRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$when", value: { $sum: 1 } } }]),
        TransportRequest.aggregate([
            { $match: inPeriod(window) },
            {
                $group: {
                    _id: null,
                    averageKg: { $avg: "$weightKg" },
                    withHelpers: { $sum: { $cond: [{ $gt: ["$helpersNeeded", 0] }, 1, 0] } },
                    upstairs: { $sum: { $cond: [{ $or: [{ $gt: ["$pickup.floor", 0] }, { $gt: ["$destination.floor", 0] }] }, 1, 0] } },
                    total: { $sum: 1 },
                },
            },
        ]),
    ]);
    const extra = weights?.[0] || { averageKg: null, withHelpers: 0, upstairs: 0, total: 0 };
    return {
        categories: named(categories),
        byCity: cities.filter((row) => row._id).map((row) => ({ city: row.city, requests: row.requests, accepted: row.accepted, unmet: row.unmet, noTransporter: row.noTransporter, unmetRate: rate(row.unmet, row.requests) })),
        routes: routes.map((row) => ({ from: row._id.from, to: row._id.to, count: row.count, accepted: row.accepted })),
        sizes: named(sizes),
        kinds: named(kinds),
        when: named(whenRows),
        hours: fillHours(hours),
        loads: { averageKg: extra.averageKg == null ? null : round(extra.averageKg, 0), helpersRate: rate(extra.withHelpers, extra.total), upstairsRate: rate(extra.upstairs, extra.total) },
    };
}

export async function transporterPrices(window) {
    const [byKind, byCategory, spread, budgets] = await Promise.all([
        TransportRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", price: { $gt: 0 } }) },
            { $group: { _id: "$kind", jobs: { $sum: 1 }, average: { $avg: "$price" }, min: { $min: "$price" }, max: { $max: "$price" } } },
        ]),
        TransportRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", price: { $gt: 0 } }) },
            { $group: { _id: "$category", average: { $avg: "$price" }, jobs: { $sum: 1 } } },
            { $sort: { jobs: -1 } },
        ]),
        TransportOffer.aggregate([
            { $match: inPeriod(window) },
            { $group: { _id: "$requestId", min: { $min: "$price" }, max: { $max: "$price" }, offers: { $sum: 1 } } },
            { $match: { offers: { $gt: 1 } } },
            { $group: { _id: null, requests: { $sum: 1 }, spread: { $avg: { $subtract: ["$max", "$min"] } }, offers: { $avg: "$offers" } } },
        ]),
        // Budget given by the client vs the accepted price.
        TransportRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", budget: { $gt: 0 }, price: { $gt: 0 } }) },
            { $group: { _id: null, jobs: { $sum: 1 }, budget: { $avg: "$budget" }, price: { $avg: "$price" } } },
        ]),
    ]);
    const priceOf = (kind) => {
        const row = byKind.find((item) => item._id === kind);
        return row ? { jobs: row.jobs, average: round(row.average, 0), min: row.min, max: row.max } : { jobs: 0, average: null, min: null, max: null };
    };
    const row = spread?.[0];
    const budget = budgets?.[0];
    return {
        prices: { city: priceOf("city"), intercity: priceOf("intercity") },
        byCategory: byCategory.filter((item) => item._id).map((item) => ({ name: item._id, average: round(item.average, 0), jobs: item.jobs })),
        competition: { requests: row?.requests || 0, averageSpread: row ? round(row.spread, 0) : null, offersPerRequest: row ? round(row.offers, 1) : null },
        budget: budget ? { jobs: budget.jobs, averageBudget: round(budget.budget, 0), averagePrice: round(budget.price, 0) } : { jobs: 0, averageBudget: null, averagePrice: null },
    };
}

export async function transporterTransporters(window, now = new Date()) {
    const fresh = new Date(now.getTime() - LIMITS.availableStaleHours * 3600000);
    const [newTransporters, offers, vehicles, services, areas, stockRows, topRows, newTrend, saved] = await Promise.all([
        countPair(TransporterProfile, window, "createdAt"),
        countPair(TransportOffer, window, "createdAt"),
        TransporterProfile.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$vehicle.type", value: { $sum: 1 }, capacity: { $avg: "$vehicle.capacityKg" } } }, { $sort: { value: -1 } }]),
        TransporterProfile.aggregate([{ $match: { status: "active" } }, { $unwind: "$services" }, { $group: { _id: "$services", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        TransporterProfile.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$serviceArea", value: { $sum: 1 } } }]),
        TransporterProfile.aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
                    available: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $eq: ["$available", true] }, { $gte: ["$availableAt", fresh] }] }, 1, 0] } },
                    withHelpers: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $gt: ["$helpers", 0] }] }, 1, 0] } },
                    withPhotos: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$images", []] } }, 0] }, 1, 0] } },
                    capacity: { $sum: { $cond: [{ $eq: ["$status", "active"] }, "$vehicle.capacityKg", 0] } },
                },
            },
        ]),
        TransportRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", transporterId: { $ne: null } }) },
            {
                $group: {
                    _id: "$transporterId",
                    jobs: { $sum: 1 },
                    delivered: { $sum: { $cond: [{ $eq: ["$jobStatus", "delivered"] }, 1, 0] } },
                    earnings: { $sum: { $cond: [{ $eq: ["$jobStatus", "delivered"] }, { $ifNull: ["$price", 0] }, 0] } },
                },
            },
            { $sort: { jobs: -1, delivered: -1 } },
            { $limit: 10 },
        ]),
        trendOf(inPeriod(window), "newTransporters", window.unit, TransporterProfile),
        savedStatistics({ Model: TransporterSaved, itemField: "transporterId", window }),
    ]);
    const profileIds = [...topRows.map((row) => row._id), ...saved.topRows.map((row) => row._id)];
    const profiles = await TransporterProfile.find({ _id: { $in: profileIds } }).select("firstName lastName companyName baseCity vehicle.type vehicle.capacityKg status").lean();
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    const describe = (id) => {
        const profile = profileOf.get(String(id));
        return {
            id: String(id),
            name: profile?.companyName || fullName(profile),
            city: profile?.baseCity || "",
            vehicleType: profile?.vehicle?.type || "",
            capacityKg: profile?.vehicle?.capacityKg || 0,
            active: profile?.status === "active",
            link: `/transporter/${id}`,
        };
    };
    const stock = stockRows?.[0] || { total: 0, active: 0, available: 0, withHelpers: 0, withPhotos: 0, capacity: 0 };
    return {
        kpis: { newTransporters, offers, saves: saved.saves },
        transporters: {
            total: stock.total,
            active: stock.active,
            availableNow: stock.available,
            withHelpers: stock.withHelpers,
            withPhotos: stock.withPhotos,
            totalCapacityKg: stock.capacity,
            vehicles: vehicles.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value, averageKg: round(row.capacity || 0, 0) })),
            services: named(services),
            areas: named(areas),
            trend: mergeTrends([newTrend], window, { newTransporters: 0 }),
            top: topRows.map((row) => ({ ...describe(row._id), jobs: row.jobs, delivered: row.delivered, earnings: row.earnings })),
            mostSaved: saved.topRows.map((row) => ({ ...describe(row._id), saves: row.saves, savers: row.savers })),
            savers: saved.savers,
        },
    };
}

const SECTIONS = { overview: transporterOverview, demand: transporterDemand, prices: transporterPrices, transporters: transporterTransporters };

export const computeTransporterSection = (section, window, now = new Date()) => (SECTIONS[section] ? SECTIONS[section](window, now) : null);
