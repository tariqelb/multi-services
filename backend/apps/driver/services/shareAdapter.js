// backend/apps/driver/services/shareAdapter.js
//
// Preview card of a shared taxi driver page (share links, see
// main/controllers/shareController.js). null when hidden, blocked or gone.

import DriverProfile from "../models/DriverProfile.js";
import { firstImage, joinParts, shortName, visibleOwner, word } from "../../main/services/share/shareText.js";

async function driver(id, lang) {
    const item = await DriverProfile.findById(id).select("userId firstName lastName status baseCity car carImages").lean();
    if (!item || item.status !== "active") return null;
    const owner = await visibleOwner(item.userId);
    if (!owner) return null;
    return {
        title: `${shortName(item.firstName || owner.firstName, item.lastName || owner.lastName)} – ${word(lang, "taxi")}`,
        description: joinParts([item.car?.make, item.car?.model].filter(Boolean).join(" "), item.baseCity),
        image: firstImage(owner.profileImage, item.carImages),
        ownerId: item.userId,
        path: `/driver/${item._id}`,
    };
}

export const driverShare = { driver };
