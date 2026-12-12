// backend/apps/vehicles/services/shareAdapter.js
//
// Preview cards of shared vehicles and spare parts (share links, see
// main/controllers/shareController.js). null when hidden or gone.

import Vehicle from "../models/Vehicle.js";
import SparePart from "../models/SparePart.js";
import { firstImage, joinParts, money, visibleOwner, word } from "../../main/services/share/shareText.js";

const numberText = (value, lang) => new Intl.NumberFormat(lang === "en" ? "en-US" : "fr-FR").format(value).replace(/ /g, " ");

async function vehicle(id, lang) {
    const item = await Vehicle.findById(id).select("userId title status listingType make model year mileage price city images").lean();
    if (!item || item.status === "Inactive" || !(await visibleOwner(item.userId))) return null;
    const price = money(item.price, lang);
    const rent = item.listingType === "rent";
    return {
        title: item.title || joinParts(item.make, item.model, item.year).replace(/ · /g, " "),
        description: joinParts(
            rent ? word(lang, "forRent") : word(lang, "forSale"),
            price ? `${price}${rent ? ` ${word(lang, "perDay")}` : ""}` : word(lang, "priceOnRequest"),
            item.year,
            item.mileage ? `${numberText(item.mileage, lang)} ${word(lang, "km")}` : "",
            item.city,
        ),
        image: firstImage(item.images),
        ownerId: item.userId,
        path: `/vehicles/${item._id}`,
    };
}

async function part(id, lang) {
    const item = await SparePart.findById(id).select("userId title brand status price city images").lean();
    if (!item || item.status === "Inactive" || !(await visibleOwner(item.userId))) return null;
    return {
        title: item.title,
        description: joinParts(item.brand, money(item.price, lang), item.city),
        image: firstImage(item.images),
        ownerId: item.userId,
        path: `/vehicles/parts/${item._id}`,
    };
}

export const vehicleShare = { vehicle, part };
