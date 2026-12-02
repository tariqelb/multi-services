// backend/apps/driver/services/taxiBlocks.js
// Is this person blocked from the Taxi service (as a driver / as a client)?

import TaxiBlock from "../models/TaxiBlock.js";

export const BLOCKED_MESSAGES = {
    driver: "Your taxi driver profile was blocked by the MultiServices team. Contact us through Feedback if you think it is a mistake.",
    client: "Your account cannot ask for a taxi any more (blocked by the MultiServices team). Contact us through Feedback if you think it is a mistake.",
};

export async function isTaxiBlocked(userId, scope, { Model = TaxiBlock } = {}) {
    if (!userId) return false;
    return Boolean(await Model.exists({ userId, scope }));
}

/** Sends the 403 answer; returns true when blocked (the caller stops). */
export async function refuseIfBlocked(res, userId, scope, options) {
    if (!(await isTaxiBlocked(userId, scope, options))) return false;
    res.status(403).json({ success: false, code: "TAXI_BLOCKED", message: BLOCKED_MESSAGES[scope] });
    return true;
}
