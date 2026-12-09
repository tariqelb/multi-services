// backend/apps/transporter/jobs/transportJobs.js
// Every minute (TRANSPORTER_EXPIRY_CRON, default "* * * * *"): requests that
// waited too long become "expired"; booked moves get their reminder; return
// trips past their date turn "done" (weekly ones are posted for next week).
// TRANSPORTER_JOBS_ENABLED=false turns it off.

import cron from "node-cron";

import { expireTransportRequests } from "../services/transportExpiry.js";
import { expireTrips } from "../services/tripService.js";

let running = false;

export function startTransportJobs(io) {
    if (process.env.TRANSPORTER_JOBS_ENABLED === "false") return;
    const schedule = process.env.TRANSPORTER_EXPIRY_CRON || "* * * * *";
    cron.schedule(schedule, async () => {
        if (running) return;
        running = true;
        try {
            const summary = await expireTransportRequests({ io });
            if (summary.expired || summary.reminders) console.log("[Transporter] Expiry:", JSON.stringify(summary));
            const trips = await expireTrips({ io, now: new Date() });
            if (trips.done || trips.repeated) console.log("[Transporter] Trips:", JSON.stringify(trips));
        } catch (error) {
            console.error("[Transporter] Expiry failed:", error);
        } finally {
            running = false;
        }
    });
    console.log(`[Transporter] Requests expiry scheduled (${schedule}).`);
}
