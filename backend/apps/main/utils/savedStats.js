// backend/apps/main/utils/savedStats.js
// Statistics of "saved for later" (saved worker profiles, favourite taxi
// drivers): how many saves in the period, by how many people, over time,
// and the items saved the most. One model per service, same shape:
// { userId, <itemField>, createdAt }.

import { countUnique, countPair, trendRows } from "./statsKit.js";
import { currentMatch } from "./analytics.js";

export async function savedStatistics({ Model, itemField, window, top = 10 }) {
    const match = currentMatch(window, "createdAt");
    const [saves, savers, itemsSaved, totalNow, trend, topRows] = await Promise.all([
        countPair(Model, window, "createdAt"),
        countUnique(Model, match, "$userId"),
        countUnique(Model, match, `$${itemField}`),
        Model.countDocuments({}),
        trendRows(Model, match, "createdAt", window.unit, "saves"),
        Model.aggregate([
            { $match: match },
            { $group: { _id: `$${itemField}`, saves: { $sum: 1 }, savers: { $addToSet: "$userId" } } },
            { $project: { saves: 1, savers: { $size: "$savers" } } },
            { $sort: { saves: -1 } },
            { $limit: top },
        ]),
    ]);
    return { saves, savers, itemsSaved, totalNow, trend, topRows };
}
