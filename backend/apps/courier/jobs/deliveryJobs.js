// backend/apps/courier/jobs/deliveryJobs.js
// Every minute (COURIER_EXPIRY_CRON, default "* * * * *"): requests that
// waited too long become "expired"; booked deliveries get their reminder.
// COURIER_JOBS_ENABLED=false turns it off.

import cron from "node-cron";

import { expireDeliveryRequests } from "../services/deliveryExpiry.js";

let running = false;

export function startDeliveryJobs(io) {
    if (process.env.COURIER_JOBS_ENABLED === "false") return;
    const schedule = process.env.COURIER_EXPIRY_CRON || "* * * * *";
    cron.schedule(schedule, async () => {
        if (running) return;
        running = true;
        try {
            const summary = await expireDeliveryRequests({ io });
            if (summary.expired || summary.reminders) console.log("[Courier] Expiry:", JSON.stringify(summary));
        } catch (error) {
            console.error("[Courier] Expiry failed:", error);
        } finally {
            running = false;
        }
    });
    console.log(`[Courier] Requests expiry scheduled (${schedule}).`);
}
