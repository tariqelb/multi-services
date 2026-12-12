// backend/apps/property/services/shareAdapter.js
//
// Preview cards of shared property pages (share links /s/:type/:id, see
// main/controllers/shareController.js): a property, a roommate announcement,
// a hotel / riad. null when the item is hidden or gone.

import Property from "../models/Property.js";
import RoommateListing from "../models/RoommateListing.js";
import Establishment from "../models/Establishment.js";
import { firstImage, joinParts, money, visibleOwner, word } from "../../main/services/share/shareText.js";

const PERIOD = { Monthly: "perMonth", Daily: "perDay" };

async function property(id, lang) {
    const item = await Property.findById(id).select("userId title status listingType propertyType rentalPeriod furnishingStatus city neighborhood price surface rooms images").lean();
    if (!item || item.status === "Inactive" || !(await visibleOwner(item.userId))) return null;
    const price = money(item.price, lang);
    const period = item.listingType === "For Rent" && PERIOD[item.rentalPeriod] ? ` ${word(lang, PERIOD[item.rentalPeriod])}` : "";
    return {
        title: item.title || joinParts(item.propertyType, item.city),
        description: joinParts(
            item.listingType === "For Sale" ? word(lang, "forSale") : word(lang, "forRent"),
            price ? `${price}${period}` : "",
            item.rooms ? `${item.rooms} ${word(lang, "rooms")}` : "",
            item.surface ? `${item.surface} m²` : "",
            joinParts(item.neighborhood, item.city).replace(" · ", ", "),
        ),
        image: firstImage(item.images),
        ownerId: item.userId,
        path: item.furnishingStatus === "Furnished" ? `/furnishedproperties/${item._id}` : `/properties/${item._id}`,
    };
}

async function roommate(id, lang) {
    const item = await RoommateListing.findById(id).select("userId title status city neighborhood individualRoomPrice totalRent images").lean();
    if (!item || ["Inactive", "Completed"].includes(item.status) || !(await visibleOwner(item.userId))) return null;
    const price = money(item.individualRoomPrice || item.totalRent, lang);
    return {
        title: item.title || item.city,
        description: joinParts(price ? `${price} ${word(lang, "perMonth")}` : "", joinParts(item.neighborhood, item.city).replace(" · ", ", ")),
        image: firstImage(item.images),
        ownerId: item.userId,
        path: `/roommates/${item._id}`,
    };
}

async function establishment(id, lang) {
    const item = await Establishment.findById(id).select("userId name accommodationType shortDescription location rooms media").lean();
    if (!item || !(await visibleOwner(item.userId))) return null;
    const prices = (item.rooms || []).map((room) => Number(room.pricePerNight)).filter((value) => value > 0);
    const from = prices.length ? money(Math.min(...prices), lang) : "";
    return {
        title: item.name,
        description: joinParts(
            item.accommodationType,
            from ? `${word(lang, "from")} ${from} ${word(lang, "perNight")}` : "",
            item.location?.city,
            item.shortDescription,
        ),
        image: firstImage(item.media?.coverPhoto, item.media?.gallery, (item.rooms || []).map((room) => room.photos)),
        ownerId: item.userId,
        path: `/establishments/${item._id}`,
    };
}

export const propertyShare = { property, roommate, establishment };
