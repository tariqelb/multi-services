// backend/apps/driver/jobs/rideJobs.js
// Every minute (DRIVER_EXPIRY_CRON, default "* * * * *"): ride requests that
// waited too long become "expired". DRIVER_JOBS_ENABLED=false turns it off.

import cron from "node-cron";

import { expireRideRequests } from "../services/rideExpiry.js";

let running = false;

export function startRideJobs(io) {
    if (process.env.DRIVER_JOBS_ENABLED === "false") return;
    const schedule = process.env.DRIVER_EXPIRY_CRON || "* * * * *";
    cron.schedule(schedule, async () => {
        if (running) return;
        running = true;
        try {
            const summary = await expireRideRequests({ io });
            if (summary.expired || summary.tripsClosed || summary.reminders || summary.confirmAsks) console.log("[Driver] Expiry:", JSON.stringify(summary));
        } catch (error) {
            console.error("[Driver] Expiry failed:", error);
        } finally {
            running = false;
        }
    });
    console.log(`[Driver] Ride requests expiry scheduled (${schedule}).`);
}
