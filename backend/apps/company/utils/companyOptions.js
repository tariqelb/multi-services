// backend/apps/company/utils/companyOptions.js
// Choices of the Services & Companies service (the frontend shows them translated).

export { CONTACT_CHANNELS, SOCIAL_NETWORKS, WEEK_DAYS } from "../../main/utils/businessPage.js";

// Kind of business.
export const COMPANY_KINDS = ["company", "agency", "studio", "office", "shop", "freelancer"];

// What they do (one main category, sub-services in free text).
export const COMPANY_CATEGORIES = [
    "cleaning",
    "construction",
    "renovation",
    "interiorDesign",
    "plumbingElectric",
    "itWeb",
    "marketing",
    "printing",
    "photoVideo",
    "events",
    "catering",
    "accounting",
    "legal",
    "consulting",
    "realEstateAgency",
    "travelAgency",
    "training",
    "translation",
    "beautyWellness",
    "health",
    "autoServices",
    "security",
    "moving",
    "insurance",
    "other",
];

export const TEAM_SIZES = ["1", "2-5", "6-20", "21-50", "51+"];
export const LANGUAGES = ["ar", "amazigh", "fr", "en", "es"];
// Where they work: their city, their region (and the cities they list), all Morocco, or online / remote.
export const SERVICE_AREAS = ["city", "region", "nationwide", "online"];
// Price of a service (optional).
export const PRICE_TYPES = ["fixed", "from", "hour", "day", "quote"];

export const VERIFICATION_STATUSES = ["none", "pending", "verified", "rejected"];
export const PROFILE_STATUSES = ["active", "hidden", "blocked"];

export const LIMITS = {
    maxImages: 8, // gallery of the company page
    maxServices: 30,
    maxBranches: 10, // addresses (each can be put on the map)
    maxCities: 20,
    maxSubServices: 12,
    descriptionMax: 3000,
    maxPrice: 10000000,
};
