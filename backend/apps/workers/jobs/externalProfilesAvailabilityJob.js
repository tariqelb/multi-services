// backend/apps/workers/jobs/externalProfilesAvailabilityJob.js
//
// Weekly check: removes external listings that are no longer available on
// their websites (every Sunday at 04:00, server time).
//
// Started by apps/workers/index.js when WORKER_EXTERNAL_PROFILES_WEEKLY_CHECK=true is set in .env.
//
// Change the schedule with WORKER_EXTERNAL_PROFILES_CHECK_CRON (cron syntax).

import cron from "node-cron";

import {
    isAvailabilityCheckRunning,
    runAvailabilityCheck,
} from "../services/externalProfiles/availabilityChecker.js";
import { getCollectionStatus } from "../services/externalProfiles/siteCollector.js";

let isRunning = false;

export function startExternalListingsAvailabilityJob() {
    const schedule = process.env.WORKER_EXTERNAL_PROFILES_CHECK_CRON || "0 5 * * 0";

    cron.schedule(schedule, async () => {
        if (isRunning || isAvailabilityCheckRunning()) {
            console.log("[Worker External Profiles] An availability check is already running.");
            return;
        }

        isRunning = true;

        try {
            // Wait for a running collection to finish.
            while (getCollectionStatus().running) {
                await new Promise((resolve) => setTimeout(resolve, 10000));
            }

            const job = await runAvailabilityCheck({ website: "all" });

            console.log("[Worker External Profiles] Weekly availability check:", job?.message);
        } catch (error) {
            console.error("[Worker External Profiles] Weekly availability check failed:", error.message);
        } finally {
            isRunning = false;
        }
    });

    console.log(`[Worker External Profiles] Availability check scheduled (${schedule}).`);
}
