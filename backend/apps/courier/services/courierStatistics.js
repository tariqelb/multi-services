// backend/apps/courier/services/courierStatistics.js
//
// Statistics of the Courier service, by tab (like the other services):
//   overview      KPIs, requests / jobs / unmet over time, from request to delivery, how requests end
//   demand        what clients move, cities, city to city routes, sizes, hours
//   prices        accepted prices (inside the city, city to city), by category, gap between offers
//   couriers  new profiles, vehicles, capacity, services, most active, saved

import CourierProfile from "../models/CourierProfile.js";
import { scopedReviews } from "../../main/services/reviews/reviewCore.js";
import CourierSaved from "../models/CourierSaved.js";
import DeliveryMessage from "../models/DeliveryMessage.js";
import DeliveryOffer from "../models/DeliveryOffer.js";
import DeliveryRequest from "../models/DeliveryRequest.js";
import { savedStatistics } from "../../main/utils/savedStats.js";
import { bucketExpression, currentMatch, fillHours, hourExpression, rate, round } from "../../main/utils/analytics.js";
import { countPair, mergeTrends } from "../../main/utils/statsKit.js";
import { LIMITS } from "../utils/deliveryOptions.js";

export const COURIER_STAT_SECTIONS = ["overview", "demand", "prices", "couriers"];

const inPeriod = (window, base = {}) => currentMatch(window, "createdAt", base);
const trendOf = (match, key, unit, Model = DeliveryRequest) =>
    Model.aggregate([{ $match: match }, { $group: { _id: bucketExpression("$createdAt", unit), [key]: { $sum: 1 } } }, { $project: { _id: 0, date: "$_id", [key]: 1 } }]);
const cityKey = (field) => ({ $toLower: { $trim: { input: { $ifNull: [field, ""] } } } });
const fullName = (profile) => (profile ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") : "—");
const named = (rows = []) => rows.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value }));

export async function courierOverview(window, now = new Date()) {
    const fresh = new Date(now.getTime() - LIMITS.availableStaleHours * 3600000);
    const [requests, accepted, delivered, expired, cancelled, noCourier, offers, newCouriers, messages, saves, reviews] = await Promise.all([
        countPair(DeliveryRequest, window, "createdAt"),
        countPair(DeliveryRequest, window, "createdAt", { status: "accepted" }),
        countPair(DeliveryRequest, window, "createdAt", { jobStatus: "delivered" }),
        countPair(DeliveryRequest, window, "createdAt", { status: "expired" }),
        countPair(DeliveryRequest, window, "createdAt", { status: "cancelled" }),
        countPair(DeliveryRequest, window, "createdAt", { notifiedCouriers: { $size: 0 } }),
        countPair(DeliveryOffer, window, "createdAt"),
        countPair(CourierProfile, window, "createdAt"),
        countPair(DeliveryMessage, window, "createdAt"),
        countPair(CourierSaved, window, "createdAt"),
        countPair(scopedReviews("courier", {}), window, "createdAt"),
    ]);
    const [trend, stock, revenue] = await Promise.all([
        Promise.all([
            trendOf(inPeriod(window), "requests", window.unit),
            trendOf(inPeriod(window, { jobStatus: "delivered" }), "delivered", window.unit),
            trendOf(inPeriod(window, { status: "expired" }), "unmet", window.unit),
            trendOf(inPeriod(window), "offers", window.unit, DeliveryOffer),
        ]),
        Promise.all([
            CourierProfile.countDocuments({ status: "active" }),
            CourierProfile.countDocuments({ status: "active", available: true, availableAt: { $gte: fresh } }),
            CourierProfile.countDocuments({ status: "blocked" }),
        ]),
        DeliveryRequest.aggregate([{ $match: inPeriod(window, { jobStatus: "delivered" }) }, { $group: { _id: null, total: { $sum: { $ifNull: ["$price", 0] } } } }]),
    ]);
    return {
        kpis: { requests, accepted, delivered, unmet: expired, cancelled, noCourier, offers, newCouriers, messages, saves, reviews },
        ratios: {
            acceptRate: rate(accepted.value, requests.value),
            deliveredRate: rate(delivered.value, requests.value),
            unmetRate: rate(expired.value, requests.value),
            noCourierRate: rate(noCourier.value, requests.value),
            offersPerRequest: requests.value ? round(offers.value / requests.value, 1) : 0,
        },
        stock: { couriers: stock[0], availableNow: stock[1], blocked: stock[2], deliveredValue: revenue[0]?.total || 0 },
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

export async function courierDemand(window) {
    const [categories, cities, routes, sizes, kinds, hours, whenRows, weights] = await Promise.all([
        DeliveryRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$category", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        DeliveryRequest.aggregate([
            { $match: inPeriod(window) },
            {
                $group: {
                    _id: cityKey("$pickup.city"),
                    city: { $first: "$pickup.city" },
                    requests: { $sum: 1 },
                    accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
                    unmet: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
                    noCourier: { $sum: { $cond: [{ $eq: [{ $size: { $ifNull: ["$notifiedCouriers", []] } }, 0] }, 1, 0] } },
                },
            },
            { $sort: { requests: -1 } },
            { $limit: 20 },
        ]),
        DeliveryRequest.aggregate([
            { $match: inPeriod(window, { kind: "intercity" }) },
            { $group: { _id: { from: "$pickup.city", to: "$destination.city" }, count: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
        ]),
        DeliveryRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$loadSize", value: { $sum: 1 } } }]),
        DeliveryRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$kind", value: { $sum: 1 } } }]),
        DeliveryRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: hourExpression("$createdAt"), count: { $sum: 1 } } }, { $project: { _id: 0, hour: "$_id", count: 1 } }]),
        DeliveryRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$when", value: { $sum: 1 } } }]),
        DeliveryRequest.aggregate([
            { $match: inPeriod(window) },
            {
                $group: {
                    _id: null,
                    averageKg: { $avg: "$weightKg" },
                    buyForMe: { $sum: { $cond: [{ $eq: ["$errand.buy", true] }, 1, 0] } },
                    cash: { $sum: { $cond: [{ $gt: ["$cashToCollect", 0] }, 1, 0] } },
                    urgent: { $sum: { $cond: ["$urgent", 1, 0] } },
                    total: { $sum: 1 },
                },
            },
        ]),
    ]);
    const extra = weights?.[0] || { averageKg: null, buyForMe: 0, cash: 0, urgent: 0, total: 0 };
    return {
        categories: named(categories),
        byCity: cities.filter((row) => row._id).map((row) => ({ city: row.city, requests: row.requests, accepted: row.accepted, unmet: row.unmet, noCourier: row.noCourier, unmetRate: rate(row.unmet, row.requests) })),
        routes: routes.map((row) => ({ from: row._id.from, to: row._id.to, count: row.count, accepted: row.accepted })),
        sizes: named(sizes),
        kinds: named(kinds),
        when: named(whenRows),
        hours: fillHours(hours),
        loads: { averageKg: extra.averageKg == null ? null : round(extra.averageKg, 0), buyForMeRate: rate(extra.buyForMe, extra.total), cashRate: rate(extra.cash, extra.total), urgentRate: rate(extra.urgent, extra.total) },
    };
}

export async function courierPrices(window) {
    const [byKind, byCategory, spread, budgets] = await Promise.all([
        DeliveryRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", price: { $gt: 0 } }) },
            { $group: { _id: "$kind", jobs: { $sum: 1 }, average: { $avg: "$price" }, min: { $min: "$price" }, max: { $max: "$price" } } },
        ]),
        DeliveryRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", price: { $gt: 0 } }) },
            { $group: { _id: "$category", average: { $avg: "$price" }, jobs: { $sum: 1 } } },
            { $sort: { jobs: -1 } },
        ]),
        DeliveryOffer.aggregate([
            { $match: inPeriod(window) },
            { $group: { _id: "$requestId", min: { $min: "$price" }, max: { $max: "$price" }, offers: { $sum: 1 } } },
            { $match: { offers: { $gt: 1 } } },
            { $group: { _id: null, requests: { $sum: 1 }, spread: { $avg: { $subtract: ["$max", "$min"] } }, offers: { $avg: "$offers" } } },
        ]),
        // Budget given by the client vs the accepted price.
        DeliveryRequest.aggregate([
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

export async function courierCouriers(window, now = new Date()) {
    const fresh = new Date(now.getTime() - LIMITS.availableStaleHours * 3600000);
    const [newCouriers, offers, vehicles, services, areas, stockRows, topRows, newTrend, saved] = await Promise.all([
        countPair(CourierProfile, window, "createdAt"),
        countPair(DeliveryOffer, window, "createdAt"),
        CourierProfile.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$vehicle.type", value: { $sum: 1 }, capacity: { $avg: "$vehicle.capacityKg" } } }, { $sort: { value: -1 } }]),
        CourierProfile.aggregate([{ $match: { status: "active" } }, { $unwind: "$services" }, { $group: { _id: "$services", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        CourierProfile.aggregate([{ $match: { status: "active" } }, { $group: { _id: "$serviceArea", value: { $sum: 1 } } }]),
        CourierProfile.aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
                    available: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $eq: ["$available", true] }, { $gte: ["$availableAt", fresh] }] }, 1, 0] } },
                    buyForMe: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $in: ["buyForMe", { $ifNull: ["$extras", []] }] }] }, 1, 0] } },
                    withPhotos: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$images", []] } }, 0] }, 1, 0] } },
                    capacity: { $sum: { $cond: [{ $eq: ["$status", "active"] }, "$vehicle.capacityKg", 0] } },
                },
            },
        ]),
        DeliveryRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", courierId: { $ne: null } }) },
            {
                $group: {
                    _id: "$courierId",
                    jobs: { $sum: 1 },
                    delivered: { $sum: { $cond: [{ $eq: ["$jobStatus", "delivered"] }, 1, 0] } },
                    earnings: { $sum: { $cond: [{ $eq: ["$jobStatus", "delivered"] }, { $ifNull: ["$price", 0] }, 0] } },
                },
            },
            { $sort: { jobs: -1, delivered: -1 } },
            { $limit: 10 },
        ]),
        trendOf(inPeriod(window), "newCouriers", window.unit, CourierProfile),
        savedStatistics({ Model: CourierSaved, itemField: "courierId", window }),
    ]);
    const profileIds = [...topRows.map((row) => row._id), ...saved.topRows.map((row) => row._id)];
    const profiles = await CourierProfile.find({ _id: { $in: profileIds } }).select("firstName lastName companyName baseCity vehicle.type vehicle.capacityKg status").lean();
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
            link: `/delivery-man/${id}`,
        };
    };
    const stock = stockRows?.[0] || { total: 0, active: 0, available: 0, buyForMe: 0, withPhotos: 0, capacity: 0 };
    return {
        kpis: { newCouriers, offers, saves: saved.saves },
        couriers: {
            total: stock.total,
            active: stock.active,
            availableNow: stock.available,
            buyForMe: stock.buyForMe,
            withPhotos: stock.withPhotos,
            totalCapacityKg: stock.capacity,
            vehicles: vehicles.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value, averageKg: round(row.capacity || 0, 0) })),
            services: named(services),
            areas: named(areas),
            trend: mergeTrends([newTrend], window, { newCouriers: 0 }),
            top: topRows.map((row) => ({ ...describe(row._id), jobs: row.jobs, delivered: row.delivered, earnings: row.earnings })),
            mostSaved: saved.topRows.map((row) => ({ ...describe(row._id), saves: row.saves, savers: row.savers })),
            savers: saved.savers,
        },
    };
}

const SECTIONS = { overview: courierOverview, demand: courierDemand, prices: courierPrices, couriers: courierCouriers };

export const computeCourierSection = (section, window, now = new Date()) => (SECTIONS[section] ? SECTIONS[section](window, now) : null);
