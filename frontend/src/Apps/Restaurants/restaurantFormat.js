// src/Apps/Restaurants/restaurantFormat.js
// Choices (same as the backend restaurant/utils/restaurantOptions.js), labels,
// colours and small helpers of the Snacks & Restaurants pages.

import moroccanCities from "../../data/moroccanCities";

export { SOCIAL_NETWORKS, WEEK_DAYS, dayLabel, hasContact, hoursByDay } from "../../Components/Business/businessUtils";

export const COLOR = "#DC2626";
export const DARK = "#B91C1C";
export const SOFT = "tint.FEE2E2"; // pale red (dark tint in dark mode); only used as bgcolor
/** Buttons in the colour of the service. */
export const filledSx = { bgcolor: COLOR, color: "#fff", "&:hover": { bgcolor: DARK } };
export const outlinedSx = { color: COLOR, borderColor: "rgba(220,38,38,.45)", "&:hover": { borderColor: COLOR, bgcolor: "rgba(220,38,38,.06)" } };

export const KINDS = [
    { value: "snack", label: "Snack" },
    { value: "restaurant", label: "Restaurant" },
    { value: "cafe", label: "Café" },
    { value: "pastry", label: "Pastry shop" },
    { value: "foodTruck", label: "Food truck" },
    { value: "caterer", label: "Caterer" },
];
export const CUISINES = [
    { value: "moroccan", label: "Moroccan" },
    { value: "fastFood", label: "Fast food" },
    { value: "pizza", label: "Pizza" },
    { value: "tacos", label: "Tacos" },
    { value: "burgers", label: "Burgers" },
    { value: "sandwiches", label: "Sandwiches" },
    { value: "shawarma", label: "Shawarma" },
    { value: "grill", label: "Grill" },
    { value: "fish", label: "Fish and seafood" },
    { value: "sushi", label: "Sushi" },
    { value: "asian", label: "Asian" },
    { value: "italian", label: "Italian" },
    { value: "breakfast", label: "Breakfast" },
    { value: "pastry", label: "Pastries and sweets" },
    { value: "juice", label: "Juices and smoothies" },
    { value: "healthy", label: "Healthy" },
    { value: "other", label: "Other" },
];
export const MODES = [
    { value: "dineIn", label: "Eat in" },
    { value: "takeaway", label: "Takeaway" },
    { value: "delivery", label: "Delivery" },
];
export const PAYMENTS = [
    { value: "cash", label: "Cash" },
    { value: "card", label: "Card" },
];
export const MAX_IMAGES = 8;
export const MAX_CUISINES = 4;
export const MAX_SECTIONS = 20;
export const MAX_DISHES = 200;
export const MAX_SIZES = 4;

const labelOf = (list, value) => list.find((item) => item.value === value)?.label || value;
export const kindLabel = (t, value) => t(`restaurantApp.kinds.${value}`, labelOf(KINDS, value));
export const cuisineLabel = (t, value) => t(`restaurantApp.cuisines.${value}`, labelOf(CUISINES, value));
export const modeLabel = (t, value) => t(`restaurantApp.modes.${value}`, labelOf(MODES, value));
export const paymentLabel = (t, value) => t(`restaurantApp.payments.${value}`, labelOf(PAYMENTS, value));

export const langOf = (i18n) => {
    const code = String(i18n?.resolvedLanguage || i18n?.language || "en").slice(0, 2);
    return ["fr", "ar"].includes(code) ? code : "en";
};

export function cityName(city, lang) {
    const found = moroccanCities.find((item) => item.en.toLowerCase() === String(city || "").toLowerCase());
    if (!found) return city || "";
    return lang === "ar" ? found.ar || found.en : found.en;
}

const locale = (lang) => (lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB");
export const formatNumber = (value, lang) => new Intl.NumberFormat(locale(lang)).format(Number(value) || 0).replace(/\u202F/g, "\u00A0");
export const money = (t, value, lang) => `${formatNumber(value, lang)} ${t("restaurantApp.currency", "MAD")}`;

export function formatDate(value, lang) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
    } catch {
        return "";
    }
}

/** "35 MAD", or "From 30 MAD" when the dish has sizes. */
export function dishPrice(t, dish, lang) {
    if (dish?.price == null) return "";
    const value = money(t, dish.price, lang);
    return dish.sizes?.length > 1 ? t("restaurantApp.price.from", "From {{price}}", { price: value }) : value;
}

export const placeText = (item, lang) => [item?.address, cityName(item?.city, lang)].filter(Boolean).join(", ");

let counter = 0;
/** A key for a new section / dish in the editor (the server gives the real id). */
export const newKey = () => `new-${Date.now().toString(36)}-${(counter += 1)}`;
export const emptyDish = () => ({ key: newKey(), id: "", name: "", description: "", price: "", sizes: [], available: true, photo: null });
export const emptySection = (name = "") => ({ key: newKey(), id: "", name, dishes: [emptyDish()] });
