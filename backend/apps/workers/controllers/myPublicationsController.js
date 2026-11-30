// backend/apps/workers/controllers/myPublicationsController.js
//
// GET /api/workers/me/publications — what the Daily worker "My publications"
// page (top bar) shows above its tabs: who I am, my rating, and how many
// things I published in this service.

import mongoose from "mongoose";

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerPortfolioItem from "../models/WorkerPortfolioItem.js";
import WorkerJobRequest from "../models/WorkerJobRequest.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import WorkerMaterialRequest from "../models/WorkerMaterialRequest.js";
import WorkerMaterialWanted from "../models/WorkerMaterialWanted.js";
import WorkerMaterialOffer from "../models/WorkerMaterialOffer.js";
import User from "../../main/models/User.js";
import { ratingSummary } from "./workerReviewController.js";
import { isAvailableNow } from "../utils/workerValidation.js";

export async function getMyPublications(req, res) {
    try {
        const userId = new mongoose.Types.ObjectId(String(req.user.userId));
        const [user, profile, materials, pendingOnMaterials, wanted, pendingOffers, sentRequests, sentOffers, jobRequests, portfolio, rating] = await Promise.all([
            User.findById(userId).select("firstName lastName profileImage createdAt").lean(),
            WorkerProfile.findOne({ userId }).select("_id status gender offers.trade offers.customTrade baseCity views availability").lean(),
            WorkerMaterial.countDocuments({ userId }),
            WorkerMaterialRequest.countDocuments({ ownerId: userId, status: "pending" }),
            WorkerMaterialWanted.countDocuments({ userId }),
            WorkerMaterialOffer.countDocuments({ ownerId: userId, status: "pending" }),
            WorkerMaterialRequest.countDocuments({ requesterId: userId }),
            WorkerMaterialOffer.countDocuments({ sellerId: userId }),
            WorkerJobRequest.countDocuments({ userId }),
            WorkerPortfolioItem.countDocuments({ userId }),
            ratingSummary(userId),
        ]);
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });

        return res.status(200).json({
            success: true,
            user: { id: String(user._id), firstName: user.firstName || "", lastName: user.lastName || "", profileImage: user.profileImage || "", memberSince: user.createdAt },
            profile: profile
                ? {
                      id: String(profile._id),
                      status: profile.status,
                      gender: profile.gender || "",
                      baseCity: profile.baseCity,
                      views: profile.views || 0,
                      // Same shape as the cards: the page shows "Available" / "Busy until…".
                      availability: { ...(profile.availability || {}), availableNow: isAvailableNow(profile.availability) },
                      trades: (profile.offers || []).map((offer) => ({ trade: offer.trade, customTrade: offer.customTrade || "" })),
                  }
                : null,
            rating,
            counts: {
                offers: (profile?.offers || []).length,
                materials,
                pendingOnMaterials,
                wanted,
                pendingOffers,
                sent: sentRequests + sentOffers,
                jobRequests,
                portfolio,
                reviews: rating.totalReviews,
            },
        });
    } catch (error) {
        console.error("[Workers] My publications error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your publications." });
    }
}
