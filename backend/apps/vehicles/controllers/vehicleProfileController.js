// backend/apps/vehicles/controllers/vehicleProfileController.js
//
// Vehicle publisher profiles (same as the property profiles):
//   GET  /api/vehicles/profiles/:userId              public profile + statistics + rating
//   GET  /api/vehicles/profiles/:userId/vehicles     public publications (?category=car|moto, page, limit)
// Reviews are shared: /api/reviews/vehicles/... (main/controllers/reviews).
//
// Only active accounts have a profile.

import { PUBLIC_CONTACT_FIELDS, publicContactOf, publicSocialLinksOf, visibilityOf } from "../../main/utils/publicProfile.js";
import mongoose from "mongoose";

import User from "../../main/models/User.js";
import Vehicle from "../models/Vehicle.js";
import VehicleDealer from "../models/VehicleDealer.js";
import { ratingSummary } from "../../main/services/reviews/reviewCore.js";
import SparePart from "../models/SparePart.js";

const VISIBLE_USER = { accountStatus: "active", deletionRequestedAt: null };
const PUBLIC_STATUSES = ["Available", "Sold", "Rented"];
const PUBLICATION_FIELDS =
    "category motoType engineCc rangeKm publisherType business.name listingType status condition make model version year mileage fuel transmission bodyType seats price rent.pricePerMonth rent.withDriver rent.insurance sale.negotiable title city neighborhood images createdAt";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));
const toObjectId = (id) => new mongoose.Types.ObjectId(String(id));
const intParam = (value, fallback, min, max) => Math.min(max, Math.max(min, Number.parseInt(value, 10) || fallback));

const findVisibleUser = (userId, fields = "_id") => User.findOne({ _id: userId, ...VISIBLE_USER }).select(fields).lean();

// -----------------------------------------------------------------------------
// Rating
// -----------------------------------------------------------------------------

/** { averageRating, totalReviews } of one publisher (shared reviews). */
export async function getVehicleRatingSummary(userId) {
    if (!isId(userId)) return { averageRating: 0, totalReviews: 0 };
    const summary = await ratingSummary("vehicles", userId);
    return { averageRating: summary.averageRating, totalReviews: summary.totalReviews };
}

// -----------------------------------------------------------------------------
// Profile
// -----------------------------------------------------------------------------

/** Counts per section (cars / motos), all and available. */
export async function getPublicationStatistics(userId, statuses = PUBLIC_STATUSES) {
    // Spare parts are counted too (Available / Sold: a part is never rented).
    const [parts] = await SparePart.aggregate([
        { $match: { userId: toObjectId(userId), status: { $in: statuses } } },
        { $group: { _id: null, total: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ["$status", "Available"] }, 1, 0] } } } },
    ]);
    const rows = await Vehicle.aggregate([
        { $match: { userId: toObjectId(userId), status: { $in: statuses } } },
        {
            $group: {
                _id: { $cond: [{ $eq: ["$category", "moto"] }, "moto", "car"] },
                total: { $sum: 1 },
                available: { $sum: { $cond: [{ $eq: ["$status", "Available"] }, 1, 0] } },
            },
        },
    ]);
    const of = (category) => rows.find((row) => row._id === category) || { total: 0, available: 0 };
    return {
        totalVehicles: of("car").total,
        availableVehicles: of("car").available,
        totalMotos: of("moto").total,
        availableMotos: of("moto").available,
        totalParts: parts?.total || 0,
        availableParts: parts?.available || 0,
    };
}

export const getVehiclePublicProfile = async (req, res) => {
    try {
        const { userId } = req.params;
        if (!isId(userId)) return res.status(400).json({ success: false, message: "Invalid user ID." });

        const user = await findVisibleUser(userId, `firstName lastName bio profileImage createdAt role ${PUBLIC_CONTACT_FIELDS}`);
        if (!user) return res.status(404).json({ success: false, message: "Publisher not found." });

        const [statistics, rating, dealer] = await Promise.all([
            getPublicationStatistics(userId),
            getVehicleRatingSummary(userId),
            VehicleDealer.findOne({ userId }).select("type name city").lean(),
        ]);

        return res.status(200).json({
            success: true,
            user: {
                id: user._id,
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                bio: user.bio || "",
                profileImage: user.profileImage || "",
                role: user.role,
                createdAt: user.createdAt,
                emailVerified: Boolean(user.emailVerified),
                phoneVerified: Boolean(user.phoneVerified),
            },
            dealer: dealer ? { type: dealer.type, name: dealer.name, city: dealer.city || "" } : null,
            // Only what the user chose to show (Settings > Public profile).
            contact: publicContactOf(user),
            // Links the user made public in Settings > Social media.
            socialLinks: publicSocialLinksOf(user),
            showRequests: visibilityOf(user).requests,
            statistics: { ...statistics, totalReviews: rating.totalReviews },
            rating,
        });
    } catch (error) {
        console.error("[Vehicles] Public profile error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this profile." });
    }
};

export const getVehicleProfilePublications = async (req, res) => {
    try {
        const { userId } = req.params;
        if (!isId(userId)) return res.status(400).json({ success: false, message: "Invalid user ID." });
        if (!(await findVisibleUser(userId))) return res.status(404).json({ success: false, message: "Publisher not found." });

        const page = intParam(req.query.page, 1, 1, 10000);
        const limit = intParam(req.query.limit, 12, 1, 48);
        const filter = { userId: toObjectId(userId), status: { $in: PUBLIC_STATUSES } };
        if (req.query.category === "moto") filter.category = "moto";
        else if (req.query.category === "car") filter.category = { $ne: "moto" };

        const [vehicles, total] = await Promise.all([
            Vehicle.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .select(PUBLICATION_FIELDS)
                .lean(),
            Vehicle.countDocuments(filter),
        ]);

        return res.status(200).json({
            success: true,
            vehicles: vehicles.map((vehicle) => ({ ...vehicle, images: (vehicle.images || []).slice(0, 1) })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
                hasMore: (page - 1) * limit + vehicles.length < total,
            },
        });
    } catch (error) {
        console.error("[Vehicles] Profile publications error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the publications." });
    }
};
