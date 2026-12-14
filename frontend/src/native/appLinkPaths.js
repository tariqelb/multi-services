// Pure helpers for app links (tested): which page of the app a website link opens.

/** "https://site/properties/1?x=1#a" -> "/properties/1?x=1#a" (null for another site). */
export function appPathFromUrl(url, siteHosts) {
    let parsed;
    try {
        parsed = new URL(url);
    } catch {
        return null;
    }
    if (!/^https?:$/.test(parsed.protocol)) return null;
    if (!siteHosts.includes(parsed.hostname.toLowerCase())) return null;
    return `${parsed.pathname || "/"}${parsed.search}${parsed.hash}`;
}

/** "/s/property/abc?lang=fr" -> { type: "property", id: "abc", lang: "fr" } (null otherwise). */
export function shareLinkParts(path) {
    const match = /^\/s\/([^/?#]+)\/([^/?#]+)\/?(?:\?([^#]*))?/.exec(path || "");
    if (!match) return null;
    const lang = new URLSearchParams(match[3] || "").get("lang") || "";
    return { type: decodeURIComponent(match[1]), id: decodeURIComponent(match[2]), lang };
}
