// src/Apps/DailyWorker/Materials/materialFormat.js
// Labels and texts of the material market (categories come from the server).

import { useEffect, useState } from "react";

import axiosInstance from "../../../api/axiosInstance";

let cache = null;
let pending = null;

/** Categories and choices (loaded once per visit). */
export function useMaterialOptions() {
    const [options, setOptions] = useState(cache);
    useEffect(() => {
        if (cache) return undefined;
        let cancelled = false;
        pending =
            pending ||
            axiosInstance.get("/workers/materials/options").then(({ data }) => {
                cache = data.options;
                return cache;
            });
        pending
            .then((value) => !cancelled && setOptions(value))
            .catch(() => {
                pending = null;
            });
        return () => {
            cancelled = true;
        };
    }, []);
    return { options, loading: !options };
}

const langOf = (i18n) => (["fr", "ar"].includes(String(i18n?.language || "").slice(0, 2)) ? String(i18n.language).slice(0, 2) : "en");
export { langOf };

export function categoryLabel(options, material, lang, t) {
    if (!material?.category) return "";
    if (material.category === "other") return material.customCategory || t("workersApp.materials.categories.other", "Other");
    const category = options?.categories?.find((item) => item.id === material.category);
    return category?.labels?.[lang] || category?.labels?.en || material.category;
}

export const conditionLabel = (t, condition) =>
    ({
        new: t("workersApp.materials.condition.new", "New"),
        likeNew: t("workersApp.materials.condition.likeNew", "Like new"),
        good: t("workersApp.materials.condition.good", "Good condition"),
        fair: t("workersApp.materials.condition.fair", "Used, works"),
        forParts: t("workersApp.materials.condition.forParts", "For parts / to repair"),
    })[condition] || condition;

export const CONDITION_COLORS = { new: "#047857", likeNew: "#0F766E", good: "#1D4ED8", fair: "#B45309", forParts: "#B91C1C" };

const money = (amount, lang) => `${Number(amount).toLocaleString(lang === "ar" ? "ar-MA" : "fr-MA")} ${lang === "ar" ? "درهم" : "MAD"}`;
export { money };

export const unitLabel = (t, unit) =>
    ({
        hour: t("workersApp.materials.units.hour", "hour"),
        day: t("workersApp.materials.units.day", "day"),
        week: t("workersApp.materials.units.week", "week"),
        month: t("workersApp.materials.units.month", "month"),
    })[unit] || unit;

/** Plural name of a rent unit: "days", "jours", "أيام". */
export const unitsPlural = (t, unit) =>
    ({
        hour: t("workersApp.materials.unitsPlural.hour", "hours"),
        day: t("workersApp.materials.unitsPlural.day", "days"),
        week: t("workersApp.materials.unitsPlural.week", "weeks"),
        month: t("workersApp.materials.unitsPlural.month", "months"),
    })[unit] || unit;

export const unitsLabel = (t, unit, count) =>
    t(`workersApp.materials.unitsCount.${unit}`, { count, defaultValue: `${count} ${unit}(s)` });

/** "1 200 MAD", "1 200 MAD each", "3 000 MAD for the lot" */
export function salePriceText(t, material, lang) {
    if (!material?.forSale?.enabled || !material.forSale.price) return "";
    const amount = money(material.forSale.price, lang);
    if (material.quantity > 1) {
        return material.priceFor === "lot"
            ? t("workersApp.materials.price.lot", "{{amount}} for the lot", { amount })
            : t("workersApp.materials.price.each", "{{amount}} each", { amount });
    }
    return amount;
}

/** "80 MAD / day" */
export function rentPriceText(t, material, lang) {
    if (!material?.forRent?.enabled || !material.forRent.price) return "";
    return t("workersApp.materials.price.rent", "{{amount}} / {{unit}}", { amount: money(material.forRent.price, lang), unit: unitLabel(t, material.forRent.unit) });
}

export function deliveryText(t, delivery, lang) {
    switch (delivery?.mode) {
        case "free":
            return t("workersApp.materials.delivery.free", "Free delivery");
        case "fee":
            return t("workersApp.materials.delivery.fee", "Delivery: {{amount}}", { amount: money(delivery.fee || 0, lang) });
        case "distance":
            return t("workersApp.materials.delivery.distance", "Delivery: price by distance");
        default:
            return t("workersApp.materials.delivery.pickup", "Pickup only");
    }
}

/** Delivery without the word "Delivery" (under a "Delivery" label). */
export function deliveryShort(t, delivery, lang) {
    switch (delivery?.mode) {
        case "free":
            return t("workersApp.materials.deliveryShort.free", "Free");
        case "fee":
            return money(delivery.fee || 0, lang);
        case "distance":
            return t("workersApp.materials.deliveryShort.distance", "Price by distance");
        default:
            return t("workersApp.materials.delivery.pickup", "Pickup only");
    }
}

export const statusLabel = (t, status) =>
    ({
        available: t("workersApp.materials.status.available", "Available"),
        reserved: t("workersApp.materials.status.reserved", "Reserved"),
        sold: t("workersApp.materials.status.sold", "Sold"),
        hidden: t("workersApp.materials.status.hidden", "Hidden"),
    })[status] || status;

export const STATUS_COLORS = { available: "success", reserved: "warning", sold: "default", hidden: "default" };

export const requestStatusLabel = (t, status) =>
    ({
        pending: t("workersApp.materials.requestStatus.pending", "Waiting for an answer"),
        accepted: t("workersApp.materials.requestStatus.accepted", "Accepted"),
        declined: t("workersApp.materials.requestStatus.declined", "Declined"),
        cancelled: t("workersApp.materials.requestStatus.cancelled", "Cancelled"),
    })[status] || status;

export const REQUEST_COLORS = { pending: "warning", accepted: "success", declined: "error", cancelled: "default" };

export const formatDay = (value, lang) =>
    value ? new Date(value).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

/** One line describing a request: "Buy · 2 items" / "Rent · 3 days from 2 Dec" */
export function requestSummary(t, request, material, lang) {
    const parts = [request.kind === "rent" ? t("workersApp.materials.request.rent", "Rent") : t("workersApp.materials.request.buy", "Buy")];
    if ((material?.quantity || 1) > 1) parts.push(t("workersApp.materials.request.items", "{{count}} item(s)", { count: request.quantity }));
    if (request.kind === "rent" && request.duration) {
        parts.push(unitsLabel(t, material?.forRent?.unit || "day", request.duration));
        if (request.startDate) parts.push(t("workersApp.materials.request.from", "from {{date}}", { date: formatDay(request.startDate, lang) }));
    }
    if (request.delivery) parts.push(t("workersApp.materials.request.withDelivery", "with delivery"));
    return parts.join(" · ");
}

/** Estimated total (same rule as the server). */
export function estimate(material, form) {
    const quantity = material.priceFor === "lot" ? 1 : Math.max(1, Number(form.quantity) || 1);
    if (form.kind === "buy") return material.forSale.price ? material.forSale.price * quantity : null;
    const duration = Number(form.duration) || 0;
    return material.forRent.price && duration ? material.forRent.price * quantity * duration : null;
}


export const materialGridSx = {
    display: "grid",
    gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))", xl: "repeat(4, minmax(0, 1fr))" },
    gap: { xs: 2, sm: 2.5, md: 3 },
    alignItems: "stretch",
    "& > *": { minWidth: 0 },
};

/* --------------------------------------------------
   Wanted ads and offers
-------------------------------------------------- */

export const wantedKindLabel = (t, kind) =>
    ({
        buy: t("workersApp.materials.wanted.kind.buy", "To buy"),
        rent: t("workersApp.materials.wanted.kind.rent", "To rent"),
        either: t("workersApp.materials.wanted.kind.either", "Buy or rent"),
    })[kind] || kind;

export const WANTED_KIND_COLORS = { buy: "#2563EB", rent: "#7C3AED", either: "#0F766E" };

/** Status shown for an ad: open, expired, found, closed. */
export const wantedState = (wanted) => (wanted.expired ? "expired" : wanted.status);

export const wantedStatusLabel = (t, state) =>
    ({
        open: t("workersApp.materials.wanted.status.open", "Looking"),
        expired: t("workersApp.materials.wanted.status.expired", "Expired"),
        found: t("workersApp.materials.wanted.status.found", "Found"),
        closed: t("workersApp.materials.wanted.status.closed", "Closed"),
    })[state] || state;

export const WANTED_STATUS_COLORS = { open: "success", expired: "default", found: "info", closed: "default" };

/** "Budget: up to 150 MAD" */
export const budgetText = (t, wanted, lang) =>
    wanted.budget ? t("workersApp.materials.wanted.budget", "Budget: up to {{amount}}", { amount: money(wanted.budget, lang) }) : t("workersApp.materials.wanted.noBudget", "Open to offers");

/** "From 5 Dec · 3 days" (rent ads). */
export function neededText(t, wanted, lang) {
    if (wanted.kind === "buy") return "";
    const parts = [];
    if (wanted.neededFrom) parts.push(t("workersApp.materials.wanted.from", "From {{date}}", { date: formatDay(wanted.neededFrom, lang) }));
    if (wanted.duration) parts.push(unitsLabel(t, wanted.durationUnit || "day", wanted.duration));
    return parts.join(" · ");
}

/** "900 MAD", "120 MAD each", "80 MAD / day" */
export function offerPriceText(t, offer, lang) {
    const amount = money(offer.price, lang);
    if (offer.priceUnit === "total") return amount;
    if (offer.priceUnit === "each") return t("workersApp.materials.price.each", "{{amount}} each", { amount });
    return t("workersApp.materials.price.rent", "{{amount}} / {{unit}}", { amount, unit: unitLabel(t, offer.priceUnit) });
}

export const offerStatusLabel = (t, status) =>
    ({
        pending: t("workersApp.materials.requestStatus.pending", "Waiting for an answer"),
        accepted: t("workersApp.materials.requestStatus.accepted", "Accepted"),
        declined: t("workersApp.materials.requestStatus.declined", "Declined"),
        cancelled: t("workersApp.materials.requestStatus.cancelled", "Cancelled"),
    })[status] || status;
