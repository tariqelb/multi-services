// backend/apps/workers/services/shareAdapter.js
//
// Preview cards of shared daily worker pages and material listings (share
// links, see main/controllers/shareController.js). null when hidden or gone.

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerMaterial from "../models/WorkerMaterial.js";
import { OTHER_TRADE, tradeById } from "../data/workerTrades.js";
import { firstImage, joinParts, money, shortName, visibleOwner, word } from "../../main/services/share/shareText.js";

const PER = { day: "perDay" };

const tradeName = (offer, lang) =>
    offer.trade === OTHER_TRADE ? offer.customTrade : tradeById(offer.trade)?.[lang] || tradeById(offer.trade)?.en || offer.customTrade || "";

async function worker(id, lang) {
    const item = await WorkerProfile.findById(id).select("userId firstName lastName status baseCity offers").lean();
    if (!item || item.status === "hidden") return null;
    const owner = await visibleOwner(item.userId);
    if (!owner) return null;
    const offers = item.offers || [];
    const trades = offers.map((offer) => tradeName(offer, lang)).filter(Boolean);
    const main = offers[0];
    const price = main && main.priceType !== "quote" ? money(main.price, lang) : "";
    return {
        title: joinParts(shortName(item.firstName || owner.firstName, item.lastName || owner.lastName), trades[0] || word(lang, "worker")).replace(" · ", " – "),
        description: joinParts(
            trades.slice(0, 3).join(", "),
            price ? `${word(lang, "from")} ${price}${PER[main.priceType] ? ` ${word(lang, PER[main.priceType])}` : ""}` : "",
            main?.experienceYears ? `${main.experienceYears} ${word(lang, "years")}` : "",
            item.baseCity,
        ),
        image: firstImage(owner.profileImage),
        ownerId: item.userId,
        path: `/daily-worker/${item._id}`,
    };
}

async function material(id, lang) {
    const item = await WorkerMaterial.findById(id).select("userId title status city forSale forRent images").lean();
    if (!item || item.status === "hidden" || !(await visibleOwner(item.userId))) return null;
    const sale = item.forSale?.enabled ? money(item.forSale.price, lang) : "";
    const rent = item.forRent?.enabled ? money(item.forRent.price, lang) : "";
    return {
        title: item.title,
        description: joinParts(
            sale ? `${word(lang, "forSale")} ${sale}` : "",
            rent ? `${word(lang, "forRent")} ${rent}${item.forRent.unit === "day" ? ` ${word(lang, "perDay")}` : ""}` : "",
            item.city,
        ),
        image: firstImage(item.images),
        ownerId: item.userId,
        path: `/daily-worker/materials/${item._id}`,
    };
}

export const workerShare = { worker, material };
