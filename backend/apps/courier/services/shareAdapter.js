// backend/apps/courier/services/shareAdapter.js
//
// Preview card of a shared courier page (share links, see
// main/controllers/shareController.js). null when hidden, blocked or gone.

import CourierProfile from "../models/CourierProfile.js";
import { firstImage, joinParts, money, shortName, visibleOwner, word } from "../../main/services/share/shareText.js";

async function courier(id, lang) {
    const item = await CourierProfile.findById(id).select("userId firstName lastName companyName status baseCity vehicle images price").lean();
    if (!item || item.status !== "active") return null;
    const owner = await visibleOwner(item.userId);
    if (!owner) return null;
    const name = item.companyName || shortName(item.firstName || owner.firstName, item.lastName || owner.lastName);
    const price = item.price?.from;
    const from = money(price, lang);
    return {
        title: `${name} – ${word(lang, "courier")}`,
        description: joinParts([item.vehicle?.make, item.vehicle?.model].filter(Boolean).join(" "), from ? `${word(lang, "from")} ${from}` : "", item.baseCity),
        image: firstImage(item.images, owner.profileImage),
        ownerId: item.userId,
        path: `/delivery-man/${item._id}`,
    };
}

export const courierShare = { courier };
