// backend/apps/workers/jobs/jobRequestJobs.js
//
// Job requests, every day:
//   - WORKER_JOBS_DIGEST_CRON (default "15 8 * * *"): one summary for the
//     workers who chose "once a day"
//   - WORKER_JOBS_EXPIRY_CRON (default "45 2 * * *"): open requests whose
//     date passed become "expired"
// WORKER_JOBS_ENABLED=false turns both off.

import cron from "node-cron";

import { expireJobRequests, runJobDigest } from "../services/jobNotifier.js";

let running = false;

async function once(name, task) {
    if (running) return;
    running = true;
    try {
        const summary = await task();
        console.log(`[Workers] ${name}:`, JSON.stringify(summary));
    } catch (error) {
        console.error(`[Workers] ${name} failed:`, error);
    } finally {
        running = false;
    }
}

export function startJobRequestJobs(io) {
    if (process.env.WORKER_JOBS_ENABLED === "false") return;
    const digest = process.env.WORKER_JOBS_DIGEST_CRON || "15 8 * * *";
    const expiry = process.env.WORKER_JOBS_EXPIRY_CRON || "45 2 * * *";
    cron.schedule(digest, () => once("Job requests daily summary", () => runJobDigest({ io })));
    cron.schedule(expiry, () => once("Job requests expiry", () => expireJobRequests()));
    console.log(`[Workers] Job requests scheduled (summary ${digest}, expiry ${expiry}).`);
}
