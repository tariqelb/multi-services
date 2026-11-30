// backend/apps/workers/jobs/externalProfilesCollectionJob.js
//
// Nightly collection (02:00, after the property and vehicle ones): for every registered worker website, collect up to
// WORKER_EXTERNAL_PROFILES_NIGHTLY_COUNT (default 30) NEW listings. Websites whose
// robots.txt forbids visiting them are skipped (checked again every night).
//
// Started by apps/workers/index.js when WORKER_EXTERNAL_PROFILES_NIGHTLY_COLLECT=true is set in .env.

import cron from "node-cron";

import { getSupportedSources } from "../services/externalProfiles/sources/externalListingSource.js";
import {
    getCollectionStatus,
    runCollection,
} from "../services/externalProfiles/siteCollector.js";

let isRunning = false;

export async function collectAllWebsites(count) {
    const perWebsite = Number(count) || Number(process.env.WORKER_EXTERNAL_PROFILES_NIGHTLY_COUNT) || 30;
    const results = [];

    for (const source of getSupportedSources()) {
        const website = source.hostnames?.[0];

        if (!website) continue;

        // Wait if an administrator started a collection manually.
        while (getCollectionStatus().running) {
            await new Promise((resolve) => setTimeout(resolve, 5000));
        }

        try {
            const job = await runCollection({ website, count: perWebsite });

            results.push({
                website,
                status: job?.status,
                saved: job?.saved ?? 0,
                alreadyInDb: job?.alreadyInDb ?? 0,
            });
        } catch (error) {
            results.push({ website, status: "failed", error: error.message });
        }
    }

    return results;
}

export function startExternalListingsCollectionJob() {
    cron.schedule(
        process.env.WORKER_EXTERNAL_PROFILES_COLLECT_CRON || "0 2 * * *",
        async () => {
            if (isRunning) {
                console.log("[Worker External Profiles] Previous collection is still running.");
                return;
            }

            isRunning = true;

            try {
                console.log("[Worker External Profiles] Starting nightly collection...");

                const results = await collectAllWebsites();

                console.log("[Worker External Profiles] Nightly collection completed:", results);
            } catch (error) {
                console.error("[Worker External Profiles] Nightly collection failed:", error);
            } finally {
                isRunning = false;
            }
        },
        {
            timezone: "Africa/Casablanca",
        }
    );

    console.log(
        "[Worker External Profiles] Nightly collection scheduled (Africa/Casablanca)."
    );
}
