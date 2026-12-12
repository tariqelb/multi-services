// backend/apps/main/services/serviceRegistry.js
//
// The main service never imports a service (property, cars...).
// Each service registers what main needs to know about its users instead:
//
//   registerService("property", {
//       userListDefaults: { publishedProperties: 0, ... },  // counters for the admin users list
//       userActivity: { publisher: ["publishedProperties"], saver: [...], ... },  // how to read them
//       getUserListStats: async (userIds) => Map(userId -> { publishedProperties, ... }),
//       getUserDetailStats: async (userId) => ({ totalPublications, ... }),
//       onUserDeleted: async (userId) => { ... },          // remove the user's data in this service
//       getUserReviews: async (userId, { limit }) => ({ averageRating, totalReviews, distribution, reviews }),
//                                                           // reviews received (My account > Reviews)
//       reviews: { ... },                                   // the shared reviews (main/services/reviews/reviewAdapter.md)
//   });

const services = new Map();

export function registerService(name, hooks = {}) {
    services.set(name, hooks);
}

export function getRegisteredServices() {
    return [...services.keys()];
}

/** What the shared review system needs from a service (see reviews/reviewAdapter.md), or null. */
export function getReviewAdapter(name) {
    return services.get(name)?.reviews || null;
}

const hooksWith = (key) => [...services.entries()].filter(([, hooks]) => typeof hooks[key] === "function");

/** Counters per user for the admin users list, merged from every service. */
export async function getUserListStats(userIds) {
    const defaults = {};
    const byUser = new Map();

    for (const hooks of services.values()) Object.assign(defaults, hooks.userListDefaults);

    const results = await Promise.all(hooksWith("getUserListStats").map(([, hooks]) => hooks.getUserListStats(userIds)));

    for (const result of results) {
        for (const [userId, stats] of result || []) {
            byUser.set(String(userId), { ...byUser.get(String(userId)), ...stats });
        }
    }

    return { defaults, byUser };
}

/** { property: { publisher: [...keys], saver: [...] }, vehicles: {...} } */
export function getUserActivityKeys() {
    const result = {};
    for (const [name, hooks] of services.entries()) {
        if (hooks.userActivity) result[name] = hooks.userActivity;
    }
    return result;
}

/** Statistics for the admin user page, merged from every service. */
export async function getUserDetailStats(userId) {
    const results = await Promise.all(hooksWith("getUserDetailStats").map(([, hooks]) => hooks.getUserDetailStats(userId)));
    return Object.assign({}, ...results);
}

/**
 * Reviews a user received, per service ("My account > Reviews"):
 * { property: { averageRating, totalReviews, distribution, reviews }, vehicles: {...}, workers: {...} }.
 * A service that fails is left out (the page shows the others).
 */
export async function getUserReviewSummaries(userId, options = {}) {
    const entries = await Promise.all(
        hooksWith("getUserReviews").map(async ([name, hooks]) => {
            try {
                return [name, await hooks.getUserReviews(userId, options)];
            } catch (error) {
                console.error(`[Account] ${name} reviews error:`, error.message);
                return null;
            }
        })
    );
    return Object.fromEntries(entries.filter(Boolean));
}

/** Called before an account is permanently deleted. A failing service stops the deletion. */
export async function deleteUserData(userId) {
    for (const [name, hooks] of hooksWith("onUserDeleted")) {
        try {
            await hooks.onUserDeleted(userId);
        } catch (error) {
            error.message = `[${name}] ${error.message}`;
            throw error;
        }
    }
}

/**
 * What a user already publishes, to prefill "Receive requests" in Settings.
 * Each service may return { property: {...} } or { vehicle: {...} } with
 * { cities, transactions, types | categories, count }.
 */
export async function getPublishingActivity(userId) {
    const results = await Promise.all(
        hooksWith("getPublishingActivity").map(([, hooks]) => hooks.getPublishingActivity(userId).catch(() => ({})))
    );
    return Object.assign({}, ...results);
}

/**
 * Summary of a listing linked in a reply to a request (only the owner's own
 * listings): { kind, id, title, image, price, priceUnit, city, link } or null.
 */
export async function getListingSummary({ kind, id, ownerId }) {
    for (const [, hooks] of hooksWith("getListingSummary")) {
        const summary = await hooks.getListingSummary({ kind, id, ownerId });
        if (summary) return summary;
    }
    return null;
}

/**
 * Public listings of a user in every service (a company page shows them):
 * [{ service, kind, id, title, image, price, priceUnit, city, link }], newest first.
 */
export async function getPublicListings(userId, { limit = 6 } = {}) {
    const results = await Promise.all(hooksWith("getPublicListings").map(([, hooks]) => hooks.getPublicListings(userId, { limit }).catch(() => [])));
    return results.flat().slice(0, limit * 3);
}

/**
 * Profiles of a user in the services where he is a provider (worker, driver,
 * transporter, delivery man): [{ service, link }].
 */
const PROVIDER_SERVICES = ["workers", "driver", "transporter", "courier"];

export async function getProviderProfiles(userId) {
    const entries = [...services.entries()].filter(([name, hooks]) => PROVIDER_SERVICES.includes(name) && typeof hooks.reviews?.profileLink === "function");
    const links = await Promise.all(entries.map(async ([name, hooks]) => ({ service: name, link: await hooks.reviews.profileLink(userId).catch(() => "") })));
    return links.filter((item) => item.link);
}

/**
 * Preview card of a shared item (share links /s/:type/:id), or null.
 * A service registers share: { <type>: async (id, lang) => ({ title, description, image, path }) | null }.
 */
export function getShareBuilder(type) {
    for (const hooks of services.values()) {
        const builder = hooks.share?.[type];
        if (typeof builder === "function") return builder;
    }
    return null;
}

/** Every shareable type (for checks and the frontend). */
export function getShareTypes() {
    return [...services.values()].flatMap((hooks) => Object.keys(hooks.share || {}));
}
