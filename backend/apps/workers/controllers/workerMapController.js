// backend/apps/workers/controllers/workerMapController.js
//
// GET /api/workers/map — workers on the map (MapTiler page /daily-worker/map):
//   - workshop / shop / garage: exact place (read from its Google Maps link);
//   - no workshop but an area link: approximate area only. The point is rounded
//     (~1 km) and moved a little, the same way for the same worker, so the map
//     never shows where someone lives.
// Hidden profiles and suspended accounts are left out. Filters run in the browser.

import WorkerProfile from "../models/WorkerProfile.js";
import User from "../../main/models/User.js";
import { hideSuspended } from "../../main/services/accountStatus.js";
import { isAvailableNow } from "../utils/workerValidation.js";
import { EMPTY_RATING, ratingsFor } from "./workerReviewController.js";

const MAP_LIMIT = 2000;

const inMorocco = (location) => {
    const lat = Number(location?.lat);
    const lng = Number(location?.lng);
    return location?.lat != null && location?.lng != null && lat >= 20 && lat <= 36 && lng >= -18 && lng <= -0.5;
};

/** Area: ~1 km grid + a fixed offset from the profile id (never the exact point). */
export function approximate(id, location) {
    const hex = String(id).slice(-6);
    const a = Number.parseInt(hex.slice(0, 3), 16) / 4095;
    const b = Number.parseInt(hex.slice(3), 16) / 4095;
    const round = (value) => Math.round(Number(value) * 100) / 100;
    return { lat: round(location.lat) + (a - 0.5) * 0.009, lng: round(location.lng) + (b - 0.5) * 0.009 };
}

/**
 * Where a worker may be shown on a map: the workshop (exact place) or the area
 * (approximate, never the exact point). null when there is no usable place.
 */
export function mapPlace(profile) {
    if (profile?.hasWorkplace && inMorocco(profile.workplace?.location)) {
        return { kind: "workshop", location: { lat: Number(profile.workplace.location.lat), lng: Number(profile.workplace.location.lng) } };
    }
    if (profile && !profile.hasWorkplace && inMorocco(profile.area?.location)) {
        return { kind: "area", location: approximate(profile._id, { lat: Number(profile.area.location.lat), lng: Number(profile.area.location.lng) }) };
    }
    return null;
}

/** One map marker, or null when the worker has no usable place. */
export function toMapWorker(profile, owner = null, now = new Date()) {
    const place = mapPlace(profile);
    if (!place) return null;
    const { kind, location } = place;

    const offers = profile.offers || [];
    const first = offers[0] || {};
    return {
        id: String(profile._id),
        kind,
        location,
        firstName: profile.firstName,
        lastName: profile.lastName,
        gender: profile.gender || "",
        profileImage: owner?.profileImage || "",
        baseCity: profile.baseCity,
        workLocation: profile.workLocation || "client",
        workplace: kind === "workshop" ? { kind: profile.workplace?.kind || "", name: profile.workplace?.name || "", image: profile.workplace?.images?.[0]?.path || "" } : null,
        trades: offers.map((offer) => ({ trade: offer.trade, customTrade: offer.customTrade || "" })),
        trade: first.trade || "",
        customTrade: first.customTrade || "",
        experienceYears: first.experienceYears || 0,
        priceType: first.priceType || "",
        price: first.price ?? null,
        offersCount: offers.length,
        availableNow: isAvailableNow(profile.availability, now),
        worksAtNight: Boolean(profile.worksAtNight),
        acceptsUrgent: Boolean(profile.acceptsUrgent),
    };
}

export const getWorkersMap = async (req, res) => {
    try {
        const now = new Date();
        const match = await hideSuspended({
            status: "active",
            $or: [
                { hasWorkplace: true, "workplace.location.lat": { $ne: null } },
                { hasWorkplace: { $ne: true }, "area.location.lat": { $ne: null } },
            ],
        });

        const profiles = await WorkerProfile.find(match)
            .sort({ updatedAt: -1 })
            .limit(MAP_LIMIT)
            .select("userId firstName lastName gender baseCity hasWorkplace workplace area workLocation offers availability worksAtNight acceptsUrgent")
            .lean();

        const owners = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } })
            .select("profileImage")
            .lean();
        const images = new Map(owners.map((owner) => [String(owner._id), owner]));

        const ratings = await ratingsFor(profiles.map((profile) => profile.userId));
        const workers = profiles
            .map((profile) => {
                const item = toMapWorker(profile, images.get(String(profile.userId)), now);
                return item && { ...item, rating: ratings.get(String(profile.userId)) || { ...EMPTY_RATING } };
            })
            .filter(Boolean);
        return res.status(200).json({ success: true, workers, total: workers.length });
    } catch (error) {
        console.error("[Workers] Map error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the workers map." });
    }
};
