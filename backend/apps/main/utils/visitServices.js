// backend/apps/main/utils/visitServices.js
//
// Which service a visited page belongs to (Admin › Visits): the path prefixes
// of each service, the same as the main bar of the frontend.
//   pageService("/driver/rides/123") -> "taxiDriver"
// serviceExpression(path) gives the same answer inside a Mongo aggregation.

export const VISIT_SERVICES = [
    {
        id: "property",
        prefixes: ["/properties", "/property", "/furnishedproperties", "/establishments", "/roommates", "/findbymap", "/search", "/reviews", "/externalListings", "/requests", "/mypublication", "/saved", "/alert", "/knowledge"],
    },
    { id: "vehicles", prefixes: ["/vehicles", "/motos"] },
    { id: "dailyWorker", prefixes: ["/daily-worker"] },
    { id: "taxiDriver", prefixes: ["/driver"] },
    { id: "transporter", prefixes: ["/transporter"] },
    { id: "deliveryMan", prefixes: ["/delivery-man"] },
    { id: "servicesCompanies", prefixes: ["/services-companies"] },
    { id: "restaurants", prefixes: ["/restaurants"] },
    // Pages shared by every service: dashboard, About pages, account, settings...
    { id: "dashboard", prefixes: ["/about-services", "/account", "/setting", "/notificationpage", "/feedback", "/profile"], exact: ["/"] },
    { id: "admin", prefixes: ["/admin", "/dashboard", "/addexternalListings"] },
    { id: "info", prefixes: ["/services", "/about", "/contact", "/privacy", "/terms"] },
    { id: "auth", prefixes: ["/login", "/signin", "/forgot-password", "/reset-password"] },
];
export const VISIT_SERVICE_IDS = [...VISIT_SERVICES.map((service) => service.id), "other"];

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "^(?:/a|/b)(?:[/?#]|$)" (or an exact "/"), case-insensitive in Mongo. */
const patternOf = (service) => {
    const parts = service.prefixes.map(escape);
    const prefix = parts.length ? `(?:${parts.join("|")})(?:[/?#]|$)` : null;
    const exact = (service.exact || []).map((path) => `${escape(path)}(?:[?#]|$)`);
    return `^(?:${[prefix, ...exact].filter(Boolean).join("|")})`;
};
const PATTERNS = VISIT_SERVICES.map((service) => ({ id: service.id, pattern: patternOf(service) }));

export function pageService(path = "") {
    const value = String(path || "");
    const found = PATTERNS.find(({ pattern }) => new RegExp(pattern, "i").test(value));
    return found ? found.id : "other";
}

/** Same as pageService, as an aggregation expression. */
export function serviceExpression(pathExpression) {
    return {
        $switch: {
            branches: PATTERNS.map(({ id, pattern }) => ({
                case: { $regexMatch: { input: { $ifNull: [pathExpression, ""] }, regex: pattern, options: "i" } },
                then: id,
            })),
            default: "other",
        },
    };
}
