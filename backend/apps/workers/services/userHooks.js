// backend/apps/workers/services/userHooks.js
//
// What the daily worker service tells the main service about a user:
// admin counters, admin user page statistics, cleanup on account deletion.

import mongoose from "mongoose";

import { serviceReviewSummary } from "../../main/services/userReviews.js";

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerPortfolioItem from "../models/WorkerPortfolioItem.js";
import { portfolio } from "../controllers/portfolio/portfolioController.js";
import { deleteWorkplaceImages } from "../controllers/workerController.js";
import WorkerJobRequest from "../models/WorkerJobRequest.js";
import WorkerJobResponse from "../models/WorkerJobResponse.js";
import { removeJobRequest } from "../controllers/jobController.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import WorkerMaterialRequest from "../models/WorkerMaterialRequest.js";
import { removeMaterial } from "../controllers/materialController.js";
import WorkerMaterialWanted from "../models/WorkerMaterialWanted.js";
import WorkerMaterialOffer from "../models/WorkerMaterialOffer.js";
import WorkerStatEvent from "../models/WorkerStatEvent.js";
import { deleteReviewsOfUser, scopedReviews } from "../../main/services/reviews/reviewCore.js";
import { removeWanted } from "../controllers/materialWantedController.js";

const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));

export const userListDefaults = {
    workerOffers: 0,
    activeWorkerOffers: 0,
    workerPortfolio: 0,
    workerJobRequests: 0,
    workerMaterials: 0,
    workerWanted: 0,
};

// How the admin users list reads these counters (summary and filters).
export const userActivity = {
    publisher: ["workerOffers", "workerMaterials"],
    activePublisher: ["activeWorkerOffers"],
    portfolio: ["workerPortfolio"],
    requests: ["workerJobRequests", "workerWanted"],
};

export async function getUserListStats(userIds) {
    const ids = userIds.map(toObjectId);
    const [profiles, portfolioRows] = await Promise.all([
        WorkerProfile.find({ userId: { $in: ids } }).select("userId status offers._id").lean(),
        WorkerPortfolioItem.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: "$userId", count: { $sum: 1 } } }]),
    ]);

    const byUser = new Map();
    for (const profile of profiles) {
        const offers = (profile.offers || []).length;
        byUser.set(String(profile.userId), {
            workerOffers: offers,
            activeWorkerOffers: profile.status === "active" ? offers : 0,
        });
    }
    for (const row of portfolioRows) {
        byUser.set(String(row._id), { ...byUser.get(String(row._id)), workerPortfolio: row.count });
    }
    const jobRows = await WorkerJobRequest.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: "$userId", count: { $sum: 1 } } }]);
    for (const row of jobRows) {
        byUser.set(String(row._id), { ...byUser.get(String(row._id)), workerJobRequests: row.count });
    }
    const materialRows = await WorkerMaterial.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: "$userId", count: { $sum: 1 } } }]);
    for (const row of materialRows) {
        byUser.set(String(row._id), { ...byUser.get(String(row._id)), workerMaterials: row.count });
    }
    const wantedRows = await WorkerMaterialWanted.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: "$userId", count: { $sum: 1 } } }]);
    for (const row of wantedRows) {
        byUser.set(String(row._id), { ...byUser.get(String(row._id)), workerWanted: row.count });
    }
    return byUser;
}

export async function getUserDetailStats(userId) {
    if (!mongoose.Types.ObjectId.isValid(String(userId))) return {};
    const [profile, articles, videos, materials, wanted, reviews] = await Promise.all([
        WorkerProfile.findOne({ userId: toObjectId(userId) }).select("status offers.trade offers.customTrade availability views").lean(),
        WorkerPortfolioItem.countDocuments({ userId: toObjectId(userId), type: "article" }),
        WorkerPortfolioItem.countDocuments({ userId: toObjectId(userId), type: "video" }),
        WorkerMaterial.countDocuments({ userId: toObjectId(userId) }),
        WorkerMaterialWanted.countDocuments({ userId: toObjectId(userId) }),
        scopedReviews("workers").countDocuments({ reviewedUser: toObjectId(userId) }),
    ]);
    return {
        workers: {
            hasProfile: Boolean(profile),
            profileId: profile ? String(profile._id) : "",
            status: profile?.status || "",
            offers: (profile?.offers || []).length,
            trades: (profile?.offers || []).map((offer) => (offer.trade === "other" ? offer.customTrade : offer.trade)),
            views: profile?.views || 0,
            portfolioArticles: articles,
            portfolioVideos: videos,
            materials,
            wanted,
            reviews,
        },
    };
}

export async function onUserDeleted(userId) {
    // His job requests (with files and answers), and his answers as a worker.
    const requests = await WorkerJobRequest.find({ userId }).lean();
    for (const request of requests) await removeJobRequest(request);
    await WorkerJobResponse.deleteMany({ workerId: userId });
    // His material listings (with photos and requests), and the requests he sent.
    const materials = await WorkerMaterial.find({ userId }).lean();
    for (const material of materials) await removeMaterial(material);
    await WorkerMaterialRequest.deleteMany({ requesterId: userId });
    // His wanted ads (with photos and offers), the offers he sent, reviews by him and about him.
    const ads = await WorkerMaterialWanted.find({ userId }).lean();
    for (const ad of ads) await removeWanted(ad);
    await WorkerMaterialOffer.deleteMany({ sellerId: userId });
    await deleteReviewsOfUser(userId, "workers");
    await portfolio.deleteUserItems(userId);
    const profiles = await WorkerProfile.find({ userId }).select("workplace.images").lean();
    for (const profile of profiles) await deleteWorkplaceImages(profile);
    await WorkerProfile.deleteMany({ userId });
    // Statistics keep the counts, not the person.
    await WorkerStatEvent.updateMany({ $or: [{ userId }, { ownerId: userId }] }, { $set: { userId: null, ownerId: null } });
}

/** Reviews this user received in the workers service (My account > Reviews). */
export const getUserReviews = (userId, options) => serviceReviewSummary("workers", userId, options);
