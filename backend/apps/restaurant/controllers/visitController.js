// backend/apps/restaurant/controllers/visitController.js
//
// The clients who contacted my restaurant from its page. Orders are made
// outside the app: the restaurant taps "Served" for a real client, who can
// then rate it (shared reviews, deal "visit"), or "Not a client".
//   GET  /api/restaurant/me/clients?tab=waiting|served
//   POST /api/restaurant/me/clients/:visitId/served
//   POST /api/restaurant/me/clients/:visitId/dismiss

import RestaurantVisit from "../models/RestaurantVisit.js";
import User from "../../main/models/User.js";
import { createAndEmitNotification } from "../../main/services/NotificationService.js";
import { LIMITS } from "../utils/restaurantOptions.js";
import { isId, restaurantOfUser } from "./restaurantController.js";

const NO_PAGE = "Publish your restaurant page first.";

/** Pure: can the restaurant still mark this visit "served"? */
export function canServe(visit, now = new Date()) {
    if (!visit || visit.servedAt || visit.dismissedAt) return false;
    return now.getTime() - new Date(visit.contactedAt).getTime() <= LIMITS.contactDays * 86400000;
}

const clientView = (user) =>
    user ? { id: String(user._id), firstName: user.firstName || "", lastName: user.lastName ? `${String(user.lastName).charAt(0)}.` : "", profileImage: user.profileImage || "" } : null;

export const listMyClients = async (req, res) => {
    try {
        const restaurant = await restaurantOfUser(req.user.userId);
        if (!restaurant) return res.status(404).json({ success: false, message: NO_PAGE });
        const tab = req.query.tab === "served" ? "served" : "waiting";
        const since = new Date(Date.now() - LIMITS.contactDays * 86400000);
        const filter = tab === "served" ? { restaurantId: restaurant._id, servedAt: { $ne: null } } : { restaurantId: restaurant._id, servedAt: null, dismissedAt: null, contactedAt: { $gte: since } };
        const visits = await RestaurantVisit.find(filter).sort(tab === "served" ? { servedAt: -1 } : { contactedAt: -1 }).limit(LIMITS.recentClients).lean();
        const users = await User.find({ _id: { $in: visits.map((visit) => visit.clientId) } }).select("firstName lastName profileImage").lean();
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        return res.status(200).json({
            success: true,
            tab,
            clients: visits.map((visit) => ({
                id: String(visit._id),
                client: clientView(userOf.get(String(visit.clientId))),
                channel: visit.channel || "",
                contacts: visit.contacts || 1,
                contactedAt: visit.contactedAt,
                servedAt: visit.servedAt,
                rated: Boolean(visit.rated),
            })),
        });
    } catch (error) {
        console.error("[Restaurant] Clients error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your clients." });
    }
};

/** POST /me/clients/:visitId/served | /dismiss */
export const markVisit = (action) => async (req, res) => {
    try {
        if (!isId(req.params.visitId)) return res.status(404).json({ success: false, message: "Client not found." });
        const restaurant = await restaurantOfUser(req.user.userId);
        if (!restaurant) return res.status(404).json({ success: false, message: NO_PAGE });
        const visit = await RestaurantVisit.findOne({ _id: req.params.visitId, restaurantId: restaurant._id }).lean();
        if (!visit) return res.status(404).json({ success: false, message: "Client not found." });
        if (!canServe(visit)) return res.status(400).json({ success: false, message: "This client can no longer be changed." });
        const now = new Date();
        await RestaurantVisit.updateOne({ _id: visit._id }, { $set: action === "served" ? { servedAt: now } : { dismissedAt: now } });
        if (action === "served") {
            Promise.resolve(
                createAndEmitNotification(req.app?.get?.("io"), {
                    userId: visit.clientId,
                    type: "restaurant_visit",
                    title: `${restaurant.name} confirmed your order`,
                    message: "How was it? Rate the food and the service.",
                    link: `/restaurants/${restaurant._id}?rate=1`,
                    data: { restaurantId: String(restaurant._id), visitId: String(visit._id) },
                })
            ).catch(() => {});
        }
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Restaurant] Visit error:", error);
        return res.status(500).json({ success: false, message: "Unable to update this client." });
    }
};
