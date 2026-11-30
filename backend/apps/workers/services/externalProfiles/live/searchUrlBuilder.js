// backend/apps/workers/services/externalProfiles/live/searchUrlBuilder.js
//
// Builds the address of a website's own search / results page from the
// user's search (trade, city, words).
//
// Each website has a "search" block in supportedSources.json:
//
//   "search": {
//     "trades": ["plumber", "electrician"],          // trades the website has pages for (optional)
//     "allCities": "maroc",                          // {city} value for "all cities" (optional)
//     "templates": [                                 // most precise first
//       { "url": "/fr/pros/{city}/{trade}" },
//       { "url": "/fr/pros/service/{trade}" },
//       { "url": "/fr/pros" }
//     ],
//     "maps": {
//       "trade": { "plumber": "plomberie", "hvac": "climatisation-froid", "any": "" },
//       "city":  { "Rabat": "rabat-sale-temara" }    // other cities: slug of the name
//     }
//   }
//
// Placeholders:
//   {city}   maps.city[city] or slug of the city, "allCities" when all
//   {trade}  maps.trade[trade] (or maps.trade.any when all)
//   {q}      the words typed by the user ("" when none)
//
// Rules:
//   - a placeholder in the PATH must get a value, otherwise the template is
//     not usable for this search;
//   - a query parameter whose placeholder has no value because the user
//     chose "all" is removed ("?ville=&category=x" -> "?category=x");
//   - a trade the user chose but the website does not know (no entry in
//     maps.trade) makes the template unusable: the next template is tried.
//
// The first usable template wins.

const PLACEHOLDER = /\{([a-zA-Z]+)\}/g;

// Usual French spellings of the city list names.
const DEFAULT_CITY_SLUGS = {
    Marrakesh: "marrakech",
    "Dar Bouazza (Tamaris)": "dar-bouazza",
    "M'diq": "mdiq",
    "Aït Melloul": "ait-melloul",
};

/** "Ksar El Kebir" -> "ksar-el-kebir" */
export function slugify(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/\(.*?\)/g, "")
        .toLowerCase()
        .replace(/['’]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

/** Value of one placeholder, or undefined when the website cannot express it. "" = not chosen. */
function placeholderValue(name, criteria, search) {
    const maps = search.maps || {};

    if (name === "city") {
        if (!criteria.city) return search.allCities ?? "";
        return maps.city?.[criteria.city] ?? DEFAULT_CITY_SLUGS[criteria.city] ?? slugify(criteria.city);
    }
    if (name === "trade") {
        const map = maps.trade || {};
        if (!criteria.trade) return map.any ?? "";
        return map[criteria.trade];
    }
    if (name === "q") return String(criteria.q || "").trim();
    return undefined;
}

/** Fill one template (null when not usable). */
function fillTemplate(origin, template, criteria, search) {
    const raw = String(template.url || "");
    const [pathPart, queryPart = ""] = raw.split("?");
    const used = { city: false, trade: false };

    const mark = (name, value) => {
        if (!value) return;
        if (name === "city") used.city = Boolean(criteria.city);
        if (name === "trade") used.trade = Boolean(criteria.trade);
    };

    // Path: every placeholder needs a value.
    let ok = true;
    const path = pathPart.replace(PLACEHOLDER, (_match, name) => {
        const value = placeholderValue(name, criteria, search);
        if (value === undefined || value === "") {
            ok = false;
            return "";
        }
        mark(name, value);
        return encodeURIComponent(String(value)).replace(/%2F/gi, "/");
    });
    if (!ok) return null;

    // Query: parameters of values not chosen are dropped.
    const params = [];
    for (const pair of queryPart.split("&").filter(Boolean)) {
        const [key, valueTemplate = ""] = pair.split("=");
        let skip = false;
        const value = valueTemplate.replace(PLACEHOLDER, (_match, name) => {
            const filled = placeholderValue(name, criteria, search);
            if (filled === undefined) {
                ok = false;
                return "";
            }
            if (filled === "") skip = true;
            mark(name, filled);
            return encodeURIComponent(String(filled));
        });
        if (!skip) params.push(`${key}=${value}`);
    }
    if (!ok) return null;

    const url = new URL(path || "/", origin);
    url.search = params.length ? `?${params.join("&")}` : "";

    return {
        url: url.href,
        // What the website already filtered: trusted for its results.
        filtered: {
            city: used.city,
            trade: used.trade || Boolean(template.trade && criteria.trade),
        },
    };
}

/**
 * Addresses to open on a website for a search (0 or 1).
 * criteria: { trade, city, q } ("" = all).
 */
export function buildSearchUrls(source, criteria) {
    const search = source?.search;
    if (!search?.templates?.length) return [];

    const origin = `https://${source.hostnames[0]}`;

    // The website has no page for this trade.
    if (criteria.trade && search.trades?.length && !search.trades.includes(criteria.trade)) return [];

    for (const template of search.templates) {
        // A template made for one trade ("plumbers" page).
        if (template.trade && template.trade !== criteria.trade) continue;
        const filled = fillTemplate(origin, template, criteria, search);
        if (filled) return [filled];
    }
    return [];
}
