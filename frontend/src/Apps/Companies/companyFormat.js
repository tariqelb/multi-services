// src/Apps/Companies/companyFormat.js
// Choices (same as the backend company/utils/companyOptions.js), labels and
// small helpers of the Services & Companies pages.

import moroccanCities from "../../data/moroccanCities";

export { SOCIAL_NETWORKS, WEEK_DAYS, dayLabel, hoursByDay } from "../../Components/Business/businessUtils";

export const COLOR = "#7C3AED";

export const CATEGORIES = [
    { value: "cleaning", label: "Cleaning" },
    { value: "construction", label: "Construction" },
    { value: "renovation", label: "Renovation and finishing" },
    { value: "interiorDesign", label: "Interior design" },
    { value: "plumbingElectric", label: "Plumbing, electricity, AC" },
    { value: "itWeb", label: "IT, web and apps" },
    { value: "marketing", label: "Marketing and communication" },
    { value: "printing", label: "Printing and signs" },
    { value: "photoVideo", label: "Photo and video" },
    { value: "events", label: "Events and weddings" },
    { value: "catering", label: "Catering" },
    { value: "accounting", label: "Accounting and tax" },
    { value: "legal", label: "Lawyers and legal" },
    { value: "consulting", label: "Consulting" },
    { value: "realEstateAgency", label: "Real estate agencies" },
    { value: "travelAgency", label: "Travel agencies" },
    { value: "training", label: "Training and courses" },
    { value: "translation", label: "Translation" },
    { value: "beautyWellness", label: "Beauty and wellness" },
    { value: "health", label: "Health and care" },
    { value: "autoServices", label: "Garages and car services" },
    { value: "security", label: "Security" },
    { value: "moving", label: "Moving companies" },
    { value: "insurance", label: "Insurance" },
    { value: "other", label: "Other services" },
];
export const KINDS = [
    { value: "company", label: "Company" },
    { value: "agency", label: "Agency" },
    { value: "studio", label: "Studio / workshop" },
    { value: "office", label: "Office / firm" },
    { value: "shop", label: "Shop / centre" },
    { value: "freelancer", label: "Independent professional" },
];
export const TEAM_SIZES = ["1", "2-5", "6-20", "21-50", "51+"];
export const LANGUAGES = [
    { value: "ar", label: "Arabic" },
    { value: "amazigh", label: "Amazigh" },
    { value: "fr", label: "French" },
    { value: "en", label: "English" },
    { value: "es", label: "Spanish" },
];
export const AREAS = [
    { value: "city", label: "In our city" },
    { value: "region", label: "In our region (the cities we list)" },
    { value: "nationwide", label: "All over Morocco" },
    { value: "online", label: "Online / remote" },
];
export const PRICE_TYPES = [
    { value: "fixed", label: "Fixed price" },
    { value: "from", label: "From" },
    { value: "hour", label: "Per hour" },
    { value: "day", label: "Per day" },
    { value: "quote", label: "On request" },
];

const labelOf = (list, value) => list.find((item) => item.value === value)?.label || value;
export const categoryLabel = (t, value) => t(`companyApp.categories.${value}`, labelOf(CATEGORIES, value));
export const kindLabel = (t, value) => t(`companyApp.kinds.${value}`, labelOf(KINDS, value));
export const languageLabel = (t, value) => t(`companyApp.languages.${value}`, labelOf(LANGUAGES, value));
export const areaLabel = (t, value) => t(`companyApp.areas.${value}`, labelOf(AREAS, value));
export const priceTypeLabel = (t, value) => t(`companyApp.priceTypes.${value}`, labelOf(PRICE_TYPES, value));
export const teamSizeLabel = (t, value) => t("companyApp.teamSize", "{{value}} people", { value });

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
export const money = (t, value, lang) => `${formatNumber(value, lang)} ${t("companyApp.currency", "MAD")}`;

export function formatDate(value, lang, withTime = true) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(locale(lang), withTime ? { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { weekday: "short", day: "numeric", month: "long" }).format(new Date(value));
    } catch {
        return "";
    }
}

/** "300 MAD", "From 300 MAD", "80 MAD / hour", "On request". */
export function servicePrice(t, service, lang) {
    if (!service || service.priceType === "quote" || service.price == null) return t("companyApp.priceTypes.quote", "On request");
    const value = money(t, service.price, lang);
    if (service.priceType === "from") return t("companyApp.price.from", "From {{price}}", { price: value });
    if (service.priceType === "hour") return t("companyApp.price.hour", "{{price}} / hour", { price: value });
    if (service.priceType === "day") return t("companyApp.price.day", "{{price}} / day", { price: value });
    return value;
}

export const placeText = (place, lang) => [place?.address, cityName(place?.city, lang)].filter(Boolean).join(", ");


export const emptyService = () => ({ id: "", title: "", description: "", priceType: "fixed", price: "" });
export const emptyBranch = (city = "") => ({ name: "", city, address: "", lat: null, lng: null, phone: "", hours: [] });
export const MAX_BRANCHES = 10;
export const MAX_IMAGES = 8;
