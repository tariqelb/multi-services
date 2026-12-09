// backend/apps/company/services/userHooks.js
// What Services & Companies tells the main service about a user: admin
// counters, admin user page statistics, cleanup on account deletion.

import mongoose from "mongoose";

import CompanyProfile from "../models/CompanyProfile.js";
import CompanySaved from "../models/CompanySaved.js";
import { portfolio } from "../controllers/portfolio/portfolioController.js";
import { removeCompanyProfile } from "../controllers/companyController.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

export const userListDefaults = { companyProfile: 0, activeCompanyProfile: 0 };

export const userActivity = {
    publisher: ["companyProfile"],
    activePublisher: ["activeCompanyProfile"],
};

export async function getUserListStats(userIds) {
    const ids = userIds.map(toObjectId);
    const profiles = await CompanyProfile.find({ ownerId: { $in: ids } }).select("ownerId status").lean();
    const byUser = new Map();
    for (const profile of profiles) byUser.set(String(profile.ownerId), { companyProfile: 1, activeCompanyProfile: profile.status === "active" ? 1 : 0 });
    return byUser;
}

export async function getUserDetailStats(userId) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return {};
    const id = toObjectId(userId);
    const [profile, saved] = await Promise.all([
        CompanyProfile.findOne({ ownerId: id }).select("name status category baseCity verification.status views contactClicks").lean(),
        CompanySaved.countDocuments({ userId: id }),
    ]);
    return {
        company: {
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            name: profile?.name || "",
            status: profile?.status || "",
            category: profile?.category || "",
            baseCity: profile?.baseCity || "",
            verification: profile?.verification?.status || "none",
            views: profile?.views || 0,
            contactClicks: profile?.contactClicks || 0,
            savedCompanies: saved,
        },
    };
}

export async function onUserDeleted(userId) {
    const id = toObjectId(userId);
    const profile = await CompanyProfile.findOne({ ownerId: id }).lean();
    await portfolio.deleteUserItems(id);
    await CompanySaved.deleteMany({ $or: [{ userId: id }, ...(profile ? [{ companyId: profile._id }] : [])] });
    if (profile) await removeCompanyProfile(profile);
}
