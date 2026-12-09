// backend/apps/company/services/companyStatistics.js
//
// Statistics of Services & Companies (one tab, "overview"): pages published,
// verification, where and what (cities, categories, kinds), how much clients
// look at them (views, contact clicks, saves) and the most viewed / contacted.

import CompanyProfile from "../models/CompanyProfile.js";
import CompanySaved from "../models/CompanySaved.js";
import { bucketExpression, currentMatch } from "../../main/utils/analytics.js";
import { countPair, mergeTrends } from "../../main/utils/statsKit.js";

export const COMPANY_STAT_SECTIONS = ["overview"];

const named = (rows = []) => rows.filter((row) => row._id !== null && row._id !== undefined && row._id !== "").map((row) => ({ name: String(row._id), value: row.value }));
const cityKey = (field) => ({ $toLower: { $trim: { input: { $ifNull: [field, ""] } } } });
const trendOf = (Model, match, key, unit) =>
    Model.aggregate([{ $match: match }, { $group: { _id: bucketExpression("$createdAt", unit), [key]: { $sum: 1 } } }, { $project: { _id: 0, date: "$_id", [key]: 1 } }]);
const top = (field) => CompanyProfile.find({ status: "active", [field]: { $gt: 0 } }).sort({ [field]: -1 }).limit(10).select(`name ${field}`).lean();

export async function companyOverview(window) {
    const active = { status: "active" };
    const [newCompanies, saves, stock, totals, categories, kinds, verification, cities, trend, mostViewed, mostContacted] = await Promise.all([
        countPair(CompanyProfile, window, "createdAt"),
        countPair(CompanySaved, window, "createdAt"),
        Promise.all([
            CompanyProfile.countDocuments(active),
            CompanyProfile.countDocuments({ ...active, "verification.status": "verified" }),
            CompanyProfile.countDocuments({ "verification.status": "pending" }),
            CompanyProfile.countDocuments({ status: "hidden" }),
            CompanyProfile.countDocuments({ status: "blocked" }),
            CompanyProfile.countDocuments({ ...active, "branches.lat": { $ne: null } }),
        ]),
        CompanyProfile.aggregate([{ $match: active }, { $group: { _id: null, views: { $sum: "$views" }, contactClicks: { $sum: "$contactClicks" } } }]),
        CompanyProfile.aggregate([{ $match: active }, { $group: { _id: "$category", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        CompanyProfile.aggregate([{ $match: active }, { $group: { _id: "$kind", value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
        CompanyProfile.aggregate([{ $group: { _id: "$verification.status", value: { $sum: 1 } } }]),
        CompanyProfile.aggregate([{ $match: active }, { $group: { _id: cityKey("$baseCity"), city: { $first: "$baseCity" }, value: { $sum: 1 } } }, { $sort: { value: -1 } }, { $limit: 12 }]),
        trendOf(CompanyProfile, currentMatch(window, "createdAt"), "companies", window.unit),
        top("views"),
        top("contactClicks"),
    ]);
    return {
        kpis: { newCompanies, saves },
        stock: {
            companies: stock[0],
            verified: stock[1],
            pendingVerification: stock[2],
            hidden: stock[3],
            blocked: stock[4],
            onMap: stock[5],
            views: totals[0]?.views || 0,
            contactClicks: totals[0]?.contactClicks || 0,
        },
        trend: mergeTrends([trend], window, { companies: 0 }),
        categories: named(categories),
        kinds: named(kinds),
        verification: named(verification),
        cities: cities.filter((row) => row._id).map((row) => ({ name: row.city, value: row.value })),
        mostViewed: mostViewed.map((row) => ({ id: String(row._id), name: row.name, value: row.views })),
        mostContacted: mostContacted.map((row) => ({ id: String(row._id), name: row.name, value: row.contactClicks })),
    };
}

export async function computeCompanySection(section, window) {
    return companyOverview(window);
}
