// backend/apps/restaurant/services/shareAdapter.js
//
// Preview card of a shared restaurant page (share links, see
// main/controllers/shareController.js). null when hidden, blocked or gone.

import RestaurantProfile from "../models/RestaurantProfile.js";
import { firstImage, joinParts, money, visibleOwner, word } from "../../main/services/share/shareText.js";

async function restaurant(id, lang) {
    const item = await RestaurantProfile.findById(id).select("ownerId name tagline city address avgPrice dishCount status logo cover images menu").lean();
    if (!item || item.status !== "active" || !(await visibleOwner(item.ownerId))) return null;
    const prices = (item.menu || []).flatMap((section) => section.dishes || []).map((dish) => Number(dish.price)).filter((value) => value > 0);
    const from = prices.length ? money(Math.min(...prices), lang) : "";
    const dishPhoto = (item.menu || []).flatMap((section) => section.dishes || []).map((dish) => dish.photo);
    return {
        title: item.name,
        description: joinParts(
            item.tagline,
            from ? `${word(lang, "from")} ${from}` : item.avgPrice ? `~${money(item.avgPrice, lang)} ${word(lang, "perPerson")}` : "",
            item.dishCount ? `${item.dishCount} ${word(lang, "dishes")}` : "",
            item.city,
        ),
        image: firstImage(item.cover, item.images, dishPhoto, item.logo),
        ownerId: item.ownerId,
        path: `/restaurants/${item._id}`,
    };
}

export const restaurantShare = { restaurant };
