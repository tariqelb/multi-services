// backend/apps/company/services/shareAdapter.js
//
// Preview card of a shared company page (share links, see
// main/controllers/shareController.js). null when hidden, blocked or gone.

import CompanyProfile from "../models/CompanyProfile.js";
import { firstImage, joinParts, visibleOwner } from "../../main/services/share/shareText.js";

async function company(id) {
    const item = await CompanyProfile.findById(id).select("ownerId name tagline description baseCity status logo cover images services").lean();
    if (!item || item.status !== "active" || !(await visibleOwner(item.ownerId))) return null;
    const services = (item.services || []).map((service) => service.title).filter(Boolean).slice(0, 3).join(", ");
    return {
        title: item.name,
        description: joinParts(item.tagline || services, item.baseCity) || item.description,
        image: firstImage(item.cover, item.images, item.logo),
        ownerId: item.ownerId,
        path: `/services-companies/${item._id}`,
    };
}

export const companyShare = { company };
