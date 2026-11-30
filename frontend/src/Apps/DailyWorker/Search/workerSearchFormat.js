// src/Apps/DailyWorker/Search/workerSearchFormat.js
// How a Daily worker search result is shown (cards, map tooltips, side panel).

import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import getImageUrl from "../../../utils/getImageUrl";
import { labelOf, langOf, tradeOf, useWorkerOptions } from "../workerOptions";
import { cityName, formatNumber, priceText } from "../workerFormat";
import { defaultCover } from "../workerPictures";
import { categoryLabel, conditionLabel, unitLabel, useMaterialOptions, wantedKindLabel } from "../Materials/materialFormat";

export const SEARCH_KINDS = ["worker", "material", "wanted"];

export const KIND_COLORS = {
    worker: "#2563EB",
    material: "#0D9488",
    wanted: "#EA580C",
};

/** Formatters for one language (stable while the language and options do not change). */
export function useWorkerSearchFormat() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const { options } = useWorkerOptions();
    const { options: materialOptions } = useMaterialOptions();

    return useMemo(() => {
        const money = (amount) => `${formatNumber(amount, lang)} ${t("workersApp.price.currency", "MAD")}`;

        const price = (result) => {
            if (result.kind === "worker") return priceText(t, { price: result.price, priceType: result.priceUnit }, lang);
            if (result.price === null || result.price === undefined) {
                return result.kind === "wanted" ? t("workersApp.search.budgetOpen", "Budget to agree") : t("workersApp.search.priceOnRequest", "Price on request");
            }
            if (result.kind === "wanted") return t("workersApp.search.budget", "Budget: {{amount}}", { amount: money(result.price) });
            if (result.priceUnit === "each") return t("workersApp.materials.price.each", "{{amount}} each", { amount: money(result.price) });
            if (result.priceUnit) return t("workersApp.materials.price.rent", "{{amount}} / {{unit}}", { amount: money(result.price), unit: unitLabel(t, result.priceUnit) });
            return money(result.price);
        };

        const tradeName = (details) =>
            details.trade === options?.other || !tradeOf(options, details.trade) ? details.customTrade || details.trade : labelOf(tradeOf(options, details.trade), lang);

        const facts = (result) => {
            const details = result.details || {};
            if (result.kind === "worker") {
                return [
                    tradeName(details),
                    details.experienceYears > 0 ? t("workersApp.search.years", "{{count}} yrs exp.", { count: details.experienceYears }) : "",
                    details.availableNow ? t("workersApp.search.availableNow", "Available now") : t("workersApp.search.busy", "Busy"),
                    details.offersCount > 1 ? t("workersApp.search.moreTrades", "+{{count}} trades", { count: details.offersCount - 1 }) : "",
                ]
                    .filter(Boolean)
                    .join(" · ");
            }
            const category = categoryLabel(materialOptions, details, lang, t);
            if (result.kind === "material") {
                return [
                    category,
                    conditionLabel(t, details.condition),
                    details.forSale && details.forRent
                        ? t("workersApp.search.saleAndRent", "Sale or rent")
                        : details.forRent
                          ? t("workersApp.search.forRent", "For rent")
                          : t("workersApp.search.forSale", "For sale"),
                    details.brand,
                ]
                    .filter(Boolean)
                    .join(" · ");
            }
            return [category, wantedKindLabel(t, details.wantedKind), details.quantity > 1 ? `× ${details.quantity}` : ""].filter(Boolean).join(" · ");
        };

        return {
            color: (result) => KIND_COLORS[result.kind] || KIND_COLORS.worker,
            kind: (result) => t(`workersApp.search.kinds.${result.kind}`, result.kind),
            price,
            place: (result) => [result.neighborhood, cityName(result.city, lang)].filter(Boolean).join(", "),
            facts,
            image: (result) => (result.image ? getImageUrl(result.image) : result.kind === "worker" ? defaultCover(result.gender) : ""),
        };
    }, [t, lang, options, materialOptions]);
}
