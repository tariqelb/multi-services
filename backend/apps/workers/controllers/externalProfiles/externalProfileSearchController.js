// backend/apps/workers/controllers/externalProfiles/externalProfileSearchController.js
//
// "Find a worker on other websites" (logged-in users): a REAL-TIME search
// on the worker websites (nothing is read from our database).
//
//   GET /api/workers/external-profiles/search/websites
//       websites the search covers (name, robots.txt status, how they are searched)
//
//   GET /api/workers/external-profiles/search
//       ?trade=plumber&city=Agadir (or all)&q=words
//       &sites=mo9ef.ma,7rafti.net&siteMode=include|exclude
//       -> up to 200 profiles read now on the websites + what happened on each website
//
//   Admin: GET / PUT /search/websites/:hostname/config   search settings of a website
//          POST /search/websites/:hostname/test          try them with a search
//
// How each website is searched: services/externalProfiles/live/liveSearch.js

import { getSupportedSources, findSourceByWebsite, updateSupportedSource } from "../../services/externalProfiles/sources/externalListingSource.js";
import { matchCityName } from "../../services/externalProfiles/listingClassifier.js";
import { TRADE_IDS } from "../../data/workerTrades.js";
import { liveSearch, scoreListing, MAX_RESULTS, clearLiveSearchCache } from "../../services/externalProfiles/live/liveSearch.js";
import { buildSearchUrls } from "../../services/externalProfiles/live/searchUrlBuilder.js";
import { isSearchEngineEnabled } from "../../services/externalProfiles/live/searchEngineFallback.js";

export { scoreListing, MAX_RESULTS };

const stripWww = (hostname) => String(hostname || "").toLowerCase().replace(/^www\./, "");

/** Registered websites with their robots.txt status and search method. */
function listWebsites() {
    return getSupportedSources()
        .map((source) => ({
            hostname: stripWww(source.hostnames?.[0]),
            sourceName: source.sourceName || stripWww(source.hostnames?.[0]),
            blocked: source.robots?.allowed === false,
            robotsReason: source.robots?.reason || null,
            robotsCheckedAt: source.robots?.checkedAt || null,
            // "website": its own results page is read; "search-engine": found through Brave.
            searchMethod: source.search?.templates?.length ? "website" : isSearchEngineEnabled() ? "search-engine" : "none",
            // Trades it has pages for ([] = every trade).
            trades: source.search?.trades || [],
            note: source.search?.note || source.note || "",
        }))
        .filter((website) => website.hostname);
}

/** "mo9ef.ma,7rafti.net, https://khadamatservices.ma/x" -> { known: [hostname], unknown: [text] } */
export function resolveSites(value) {
    const known = new Set();
    const unknown = [];
    const items = (Array.isArray(value) ? value : String(value || "").split(","))
        .map((item) => String(item).trim())
        .filter(Boolean)
        .slice(0, 30);

    for (const item of items) {
        const source = findSourceByWebsite(item);
        if (source) known.add(stripWww(source.hostnames[0]));
        else unknown.push(item.slice(0, 80));
    }
    return { known: [...known], unknown };
}

/** Query string -> clean search criteria. */
export function parseSearchQuery(query = {}) {
    // "all" (or nothing): every city of Morocco.
    const cityInput = String(query.city || "").trim().slice(0, 80);
    const allCities = !cityInput || cityInput.toLowerCase() === "all";
    return {
        city: allCities ? "" : matchCityName(cityInput) || "",
        cityInput: allCities ? "" : cityInput,
        trade: TRADE_IDS.has(query.trade) ? query.trade : "",
        q: String(query.q || "").replace(/[^\p{L}\p{N} .'-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60),
        siteMode: query.siteMode === "exclude" ? "exclude" : "include",
        sites: resolveSites(query.sites),
    };
}

// GET /search/websites
export async function getSearchWebsites(req, res) {
    try {
        return res.status(200).json({
            success: true,
            searchEngine: isSearchEngineEnabled(),
            websites: listWebsites().sort((a, b) => a.sourceName.localeCompare(b.sourceName)),
        });
    } catch (error) {
        console.error("[WorkerExternalProfiles] Search websites error:", error);
        return res.status(500).json({ success: false, message: "Could not load the websites." });
    }
}

// GET /search
export async function searchExternalListings(req, res) {
    try {
        const criteria = parseSearchQuery(req.query);

        if (criteria.cityInput && !criteria.city) {
            return res.status(400).json({ success: false, field: "city", message: "Choose a city from the list." });
        }
        if (criteria.siteMode === "include" && req.query.sites && !criteria.sites.known.length) {
            return res.status(400).json({
                success: false,
                field: "sites",
                message: "None of these websites is in our list.",
                unknownSites: criteria.sites.unknown,
            });
        }

        const chosen = new Set(criteria.sites.known);
        const sources = getSupportedSources().filter((source) => {
            const host = stripWww(source.hostnames?.[0]);
            if (!host) return false;
            if (!chosen.size) return true;
            return criteria.siteMode === "include" ? chosen.has(host) : !chosen.has(host);
        });

        const result = await liveSearch(
            plainCriteria(criteria),
            sources,
        );

        return res.status(200).json({
            success: true,
            criteria: publicCriteria(criteria),
            listings: result.listings,
            total: result.total,
            sites: result.sites,
            searchedSites: result.sites.filter((site) => site.status !== "blocked"),
            skippedSites: result.sites.filter((site) => site.status === "blocked"),
            unknownSites: criteria.sites.unknown,
            searchEngine: isSearchEngineEnabled(),
            cached: result.cached,
        });
    } catch (error) {
        console.error("[WorkerExternalProfiles] Search error:", error);
        return res.status(500).json({ success: false, message: "The search failed. Please try again." });
    }
}

/** What the live search needs. */
const plainCriteria = (criteria) => ({
    trade: criteria.trade,
    city: criteria.city,
    q: criteria.q,
});

function publicCriteria(criteria) {
    return {
        ...plainCriteria(criteria),
        siteMode: criteria.siteMode,
        sites: criteria.sites.known,
    };
}

/* ---------- admin: search settings of a website ---------- */

function sourceFromParam(req, res) {
    const source = findSourceByWebsite(req.params.hostname);
    if (!source) {
        res.status(404).json({ success: false, message: "This website is not in the list." });
        return null;
    }
    return source;
}

/** Check a search settings object; returns an error message or "". */
export function validateSearchConfig(config) {
    if (config === null) return "";
    if (typeof config !== "object" || Array.isArray(config)) return "The settings must be an object.";
    if (!Array.isArray(config.templates) || !config.templates.length) return "Add at least one template.";
    for (const template of config.templates) {
        if (!template || typeof template.url !== "string" || !template.url.startsWith("/")) {
            return 'Each template needs a "url" starting with "/".';
        }
        if (template.trade && !TRADE_IDS.has(template.trade)) return `Unknown trade "${template.trade}".`;
    }
    if (config.trades && (!Array.isArray(config.trades) || config.trades.some((trade) => !TRADE_IDS.has(trade)))) {
        return "trades must be a list of trade ids (plumber, electrician...).";
    }
    if (config.maps && (typeof config.maps !== "object" || Array.isArray(config.maps))) return "maps must be an object.";
    const tradeMap = config.maps?.trade;
    if (tradeMap && Object.keys(tradeMap).some((key) => key !== "any" && !TRADE_IDS.has(key))) {
        return "maps.trade keys must be trade ids (plumber, electrician...) or \"any\".";
    }
    if (config.resultLinkPattern) {
        try {
            new RegExp(config.resultLinkPattern);
        } catch {
            return "resultLinkPattern is not a valid regular expression.";
        }
    }
    return "";
}

// GET /search/websites/:hostname/config (admin)
export function getWebsiteSearchConfig(req, res) {
    const source = sourceFromParam(req, res);
    if (!source) return undefined;
    return res.status(200).json({ success: true, hostname: stripWww(source.hostnames[0]), search: source.search || null });
}

// PUT /search/websites/:hostname/config (admin) body: { search: {...} | null }
export function updateWebsiteSearchConfig(req, res) {
    const source = sourceFromParam(req, res);
    if (!source) return undefined;
    const config = req.body?.search ?? null;
    const message = validateSearchConfig(config);
    if (message) return res.status(400).json({ success: false, message });

    const updated = updateSupportedSource(source.hostnames[0], { search: config || undefined });
    clearLiveSearchCache();
    return res.status(200).json({ success: true, search: updated?.search || null });
}

// POST /search/websites/:hostname/test (admin) body: { search?: {...}, trade, city, q }
export async function testWebsiteSearch(req, res) {
    const source = sourceFromParam(req, res);
    if (!source) return undefined;
    const config = req.body?.search === undefined ? source.search : req.body.search;
    const message = validateSearchConfig(config ?? null);
    if (message) return res.status(400).json({ success: false, message });

    try {
        const criteria = parseSearchQuery(req.body || {});
        const testSource = { ...source, search: config || undefined };
        const plain = plainCriteria(criteria);
        const result = await liveSearch(plain, [testSource], { useCache: false });
        return res.status(200).json({
            success: true,
            urls: buildSearchUrls(testSource, plain).map((item) => item.url),
            site: result.sites[0],
            listings: result.listings.slice(0, 10),
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: String(error.message || error) });
    }
}
