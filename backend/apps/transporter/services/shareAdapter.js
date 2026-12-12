// backend/apps/transporter/services/shareAdapter.js
//
// Preview card of a shared transporter page (share links, see
// main/controllers/shareController.js). null when hidden, blocked or gone.

import TransporterProfile from "../models/TransporterProfile.js";
import { firstImage, joinParts, money, shortName, visibleOwner, word } from "../../main/services/share/shareText.js";

async function transporter(id, lang) {
    const item = await TransporterProfile.findById(id).select("userId firstName lastName companyName status baseCity vehicle images price").lean();
    if (!item || item.status !== "active") return null;
    const owner = await visibleOwner(item.userId);
    if (!owner) return null;
    const name = item.companyName || shortName(item.firstName || owner.firstName, item.lastName || owner.lastName);
    const price = item.price?.from;
    const from = money(price, lang);
    return {
        title: `${name} – ${word(lang, "transporter")}`,
        description: joinParts([item.vehicle?.make, item.vehicle?.model].filter(Boolean).join(" "), from ? `${word(lang, "from")} ${from}` : "", item.baseCity),
        image: firstImage(item.images, owner.profileImage),
        ownerId: item.userId,
        path: `/transporter/${item._id}`,
    };
}

export const transporterShare = { transporter };
