// backend/apps/property/services/reviewAdapter.js
//
// What the shared reviews need from Property (main/services/reviews/reviewAdapter.md):
//   providers   publishers of a property, a roommate listing or an establishment
//   contact     a call / WhatsApp / message about one of his listings, an
//               answer to a request (either way)
//   deals       "I rented / bought this" on a property (main ServiceDeal, the
//               owner confirms)

import mongoose from "mongoose";

import Property from "../models/Property.js";
import RoommateListing from "../models/RoommateListing.js";
import Establishment from "../models/Establishment.js";
import PropertyContact from "../models/PropertyContact.js";
import ListingContact from "../models/ListingContact.js";
import PropertyRequestResponse from "../models/PropertyRequestResponse.js";
import User from "../../main/models/User.js";

const isId = (value) => mongoose.isValidObjectId(String(value || ""));

export const propertyReviewAdapter = {
    path: "/reviews",
    isProvider: async (userId) => Boolean((await Property.exists({ userId })) || (await RoommateListing.exists({ userId })) || (await Establishment.exists({ userId }))),
    profileLink: async (userId) => `/profile/${userId}`,
    publisherIds: async () => {
        const lists = await Promise.all([Property.distinct("userId"), RoommateListing.distinct("userId"), Establishment.distinct("userId")]);
        return [...new Map(lists.flat().map((id) => [String(id), id])).values()];
    },
    profileIds: async (userIds) => new Map(userIds.map((id) => [String(id), id])),
    interacted: async (clientId, providerId) =>
        Boolean(
            (await PropertyContact.exists({ clientId, ownerId: providerId })) ||
                (await ListingContact.exists({ clientId, ownerId: providerId })) ||
                (await PropertyRequestResponse.exists({ $or: [{ requesterId: clientId, responderId: providerId }, { requesterId: providerId, responderId: clientId }] }))
        ),
    dealItem: async ({ itemType, itemId }) => {
        if (itemType !== "property" || !isId(itemId)) return null;
        const property = await Property.findById(itemId).select("userId title listingType").lean();
        if (!property || !(await User.exists({ _id: property.userId, accountStatus: "active" }))) return null;
        return { providerId: property.userId, title: property.title, link: `/properties/${property._id}`, kinds: property.listingType === "For Sale" ? ["sale"] : ["rent"] };
    },
};
