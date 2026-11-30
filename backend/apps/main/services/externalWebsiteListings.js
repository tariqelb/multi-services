// backend/apps/main/services/externalWebsiteListings.js
//
// Admin > External listings (property, vehicles, workers): open a website
// card, see every listing saved from it with its link, and delete the ones
// the administrator does not want — even listings that are still available
// on the website. Deleted listings are remembered (unless "remember" is
// false), so the next collection does not bring them back.
//
// Each service builds its two handlers with its own models:
//
//   const { listWebsiteListings, removeWebsiteListings } = websiteListingsHandlers({
//       Model: VehicleExternalListing,
//       getSources: getSupportedSources,
//       removeListings,                       // services/externalListings/removedListings.js
//       extraFields: "listingType category",  // shown under the title
//       log: "[VehicleExternalListings]",
//   });
//
//   GET  .../websites/:hostname/listings   ?q=&status=active|unavailable|error&page=&limit=
//        -> { website: { sourceName, hostname, registered }, listings, pagination, counts: { total, active, unavailable, error } }
//   POST .../websites/:hostname/listings/remove   { ids: [...], remember: true }
//        -> { removed }

import mongoose from "mongoose";

export const MAX_PAGE_SIZE = 100;
export const MAX_REMOVE_AT_ONCE = 200;
const STATUSES = ["active", "unavailable", "error"];
const BASE_FIELDS = "_id title sourceUrl sourceDomain sourceName status imageUrl price currency city createdAt lastCheckedAt clicks";

export const stripWww = (hostname) =>
    String(hostname || "")
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .replace(/^www\./, "");

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The website of a card: its registered name and every spelling of its
 * domain ("site.ma", "www.site.ma"). A website removed from the list keeps its
 * listings: they can still be opened by domain.
 */
export function websiteOf(hostname, sources = []) {
    const wanted = stripWww(hostname);
    if (!wanted || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(wanted)) return null;

    const source = sources.find((item) => (item.hostnames || []).some((host) => stripWww(host) === wanted));
    const bare = [...new Set([wanted, ...(source?.hostnames || []).map(stripWww)])];
    return {
        sourceName: source?.sourceName || wanted,
        hostname: wanted,
        registered: Boolean(source),
        domains: [...new Set(bare.flatMap((domain) => [domain, `www.${domain}`]))],
    };
}

/** Filter of one website's listings (status / words in the title or the link). */
export function websiteFilter(website, { status, q } = {}) {
    const filter = { sourceDomain: { $in: website.domains } };
    if (STATUSES.includes(status)) filter.status = status;
    const words = String(q || "").trim().slice(0, 80);
    if (words) {
        const pattern = new RegExp(escapeRegex(words), "i");
        filter.$or = [{ title: pattern }, { sourceUrl: pattern }];
    }
    return filter;
}

/** Valid, distinct listing ids (at most MAX_REMOVE_AT_ONCE). */
export function cleanIds(ids) {
    const list = Array.isArray(ids) ? ids : [];
    return [...new Set(list.map(String).filter((id) => mongoose.Types.ObjectId.isValid(id)))].slice(0, MAX_REMOVE_AT_ONCE);
}

const adminName = (req) => req.user?.email || req.user?.userId || req.user?.id || "admin";

export function websiteListingsHandlers({ Model, getSources, removeListings, extraFields = "", log = "[ExternalListings]" }) {
    const fields = `${BASE_FIELDS} ${extraFields}`.trim();

    async function listWebsiteListings(req, res) {
        try {
            const website = websiteOf(req.params.hostname, getSources());
            if (!website) return res.status(400).json({ success: false, message: "Invalid website." });

            const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
            const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
            const filter = websiteFilter(website, req.query);

            const [listings, total, byStatus] = await Promise.all([
                Model.find(filter)
                    .select(fields)
                    .sort({ createdAt: -1, _id: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                Model.countDocuments(filter),
                Model.aggregate([{ $match: { sourceDomain: { $in: website.domains } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
            ]);

            const counts = { total: 0, active: 0, unavailable: 0, error: 0 };
            for (const item of byStatus) {
                if (item._id in counts) counts[item._id] = item.count;
                counts.total += item.count;
            }

            return res.status(200).json({
                success: true,
                website: { sourceName: website.sourceName, hostname: website.hostname, registered: website.registered },
                listings,
                pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
                counts,
            });
        } catch (error) {
            console.error(`${log} Website listings error:`, error);
            return res.status(500).json({ success: false, message: "Could not load the listings of this website." });
        }
    }

    async function removeWebsiteListings(req, res) {
        try {
            const website = websiteOf(req.params.hostname, getSources());
            if (!website) return res.status(400).json({ success: false, message: "Invalid website." });

            const ids = cleanIds(req.body?.ids);
            if (!ids.length) return res.status(400).json({ success: false, message: "Choose the listings to delete." });

            // Only listings of this website: an id of another website is ignored.
            const items = await Model.find({ _id: { $in: ids }, sourceDomain: { $in: website.domains } })
                .select("_id sourceUrl sourceDomain title")
                .lean();
            if (!items.length) return res.status(404).json({ success: false, message: "These listings no longer exist." });

            // Remembered by default: the next collection skips them.
            const remember = req.body?.remember !== false;
            const reason = "Deleted by an administrator.";
            const removed = await removeListings(items, {
                reasonById: Object.fromEntries(items.map((item) => [String(item._id), reason])),
                removedBy: adminName(req),
                remember,
            });

            console.log(`${log} ${adminName(req)} deleted ${removed} listing(s) of ${website.hostname} (remember: ${remember}).`);
            return res.status(200).json({ success: true, removed, remembered: remember });
        } catch (error) {
            console.error(`${log} Delete website listings error:`, error);
            return res.status(500).json({ success: false, message: "Could not delete these listings." });
        }
    }

    return { listWebsiteListings, removeWebsiteListings };
}
