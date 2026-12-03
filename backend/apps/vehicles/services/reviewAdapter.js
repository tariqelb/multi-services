// backend/apps/vehicles/services/reviewAdapter.js
//
// What the shared reviews need from Vehicles (main/services/reviews/reviewAdapter.md):
//   providers   publishers of a vehicle or a spare part, dealers
//   contact     a call / WhatsApp from one of his publications, an answer to a request
//   deals       "I rented / bought this" on a vehicle or a part (main ServiceDeal,
//               the publisher confirms)

import mongoose from "mongoose";

import Vehicle from "../models/Vehicle.js";
import SparePart from "../models/SparePart.js";
import VehicleDealer from "../models/VehicleDealer.js";
import VehicleStatEvent from "../models/VehicleStatEvent.js";
import VehicleRequestResponse from "../models/VehicleRequestResponse.js";
import User from "../../main/models/User.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));

export const vehicleReviewAdapter = {
    path: "/vehicles/reviews",
    isProvider: async (userId) => Boolean((await Vehicle.exists({ userId })) || (await SparePart.exists({ userId })) || (await VehicleDealer.exists({ userId }))),
    profileLink: async (userId) => `/vehicles/profile/${userId}`,
    publisherIds: async () => {
        const [vehicles, parts] = await Promise.all([Vehicle.distinct("userId"), SparePart.distinct("userId")]);
        return [...new Map([...vehicles, ...parts].map((id) => [String(id), id])).values()];
    },
    profileIds: async (userIds) => new Map(userIds.map((id) => [String(id), id])),
    interacted: async (clientId, providerId) =>
        Boolean(
            (await VehicleStatEvent.exists({ kind: "contact", userId: clientId, ownerId: providerId })) ||
                (await VehicleRequestResponse.exists({ $or: [{ requesterId: clientId, responderId: providerId }, { requesterId: providerId, responderId: clientId }] }))
        ),
    dealItem: async ({ itemType, itemId }) => {
        if (!isId(itemId)) return null;
        if (itemType === "vehicle") {
            const vehicle = await Vehicle.findById(itemId).select("userId title listingType").lean();
            if (!vehicle || !(await User.exists({ _id: vehicle.userId, accountStatus: "active" }))) return null;
            return { providerId: vehicle.userId, title: vehicle.title, link: `/vehicles/${vehicle._id}`, kinds: vehicle.listingType === "rent" ? ["rent"] : ["sale"] };
        }
        if (itemType === "part") {
            const part = await SparePart.findById(itemId).select("userId title").lean();
            if (!part) return null;
            return { providerId: part.userId, title: part.title, link: `/vehicles/parts/${part._id}`, kinds: ["sale"] };
        }
        return null;
    },
};
