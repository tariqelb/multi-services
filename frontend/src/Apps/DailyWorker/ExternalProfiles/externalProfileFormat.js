// src/Apps/DailyWorker/ExternalProfiles/externalProfileFormat.js
//
// Texts of a profile published on another website (cards and filters).

import { formatNumber } from "../workerFormat";
import { labelOf, tradeOf } from "../workerOptions";

/** "Plumber", or what the website wrote when the trade is not in our list. */
export function externalTradeLabel(t, options, listing, lang) {
    if (!listing?.trade) return listing?.tradeText || "";
    if (listing.trade === (options?.other || "other")) return listing.tradeText || t("workersApp.trade.otherTrades", "Other trades");
    return labelOf(tradeOf(options, listing.trade), lang) || listing.tradeText || listing.trade;
}

export function externalPriceText(t, listing, lang) {
    if (listing.price === null || listing.price === undefined) return t("workerExternal.card.priceOnWebsite", "Price on the website");
    const amount = `${formatNumber(listing.price, lang)} ${t("workersApp.price.currency", "MAD")}`;
    if (listing.priceUnit === "day") return t("workersApp.price.perDay", "{{amount}} / day", { amount });
    if (listing.priceUnit === "hour") return t("workersApp.price.perHour", "{{amount}} / hour", { amount });
    return amount;
}
