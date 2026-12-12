// backend/apps/main/utils/mixedSources.js
//
// External listings (property, vehicles, daily workers) come from several
// websites, often collected one website at a time. The "All listings" pages
// show them mixed: one listing of each website in turn (round robin), each
// website keeping its own order (newest first).

const sourceKey = (item) => String(item?.sourceDomain || item?.sourceName || "").toLowerCase();

/** Round robin by website, keeping each website's order. Pure. */
export function mixBySource(items, keyOf = sourceKey) {
    const groups = new Map();
    for (const item of items) {
        const key = keyOf(item);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }
    const queues = [...groups.values()];
    const mixed = [];
    for (let round = 0; mixed.length < items.length; round += 1) {
        for (const queue of queues) {
            if (round < queue.length) mixed.push(queue[round]);
        }
    }
    return mixed;
}

/**
 * One page of a mixed list: the keys of every matching listing are read
 * (newest first), mixed, cut to the page, then the page's documents loaded.
 */
export async function findMixedPage(Model, filter, { page = 1, limit = 12, select = "" } = {}) {
    const keys = await Model.find(filter).select("_id sourceDomain sourceName").sort({ createdAt: -1, _id: -1 }).lean();
    const ids = mixBySource(keys)
        .slice((page - 1) * limit, page * limit)
        .map((item) => item._id);
    if (!ids.length) return [];
    let query = Model.find({ _id: { $in: ids } });
    if (select) query = query.select(select);
    const byId = new Map((await query.lean()).map((doc) => [String(doc._id), doc]));
    return ids.map((id) => byId.get(String(id))).filter(Boolean);
}
