// src/Apps/DailyWorker/Jobs/jobFormat.js
//
// Texts of a job request: status, when, budget, materials.

import { formatNumber } from "../workerFormat";

export const STATUS_COLORS = { open: "success", filled: "info", completed: "default", cancelled: "default", expired: "warning" };

export const statusLabel = (t, status) =>
    ({
        open: t("workersApp.jobs.status.open", "Open"),
        filled: t("workersApp.jobs.status.filled", "Worker found"),
        completed: t("workersApp.jobs.status.completed", "Completed"),
        cancelled: t("workersApp.jobs.status.cancelled", "Cancelled"),
        expired: t("workersApp.jobs.status.expired", "Expired"),
    })[status] || status;

export function formatDay(value, lang) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
            timeZone: "UTC",
        }).format(new Date(value));
    } catch {
        return "";
    }
}

export const timeOfDayLabel = (t, value) =>
    ({
        any: t("workersApp.jobs.time.any", "Any time"),
        morning: t("workersApp.jobs.time.morning", "Morning"),
        afternoon: t("workersApp.jobs.time.afternoon", "Afternoon"),
        evening: t("workersApp.jobs.time.evening", "Evening"),
        night: t("workersApp.jobs.time.night", "Night"),
    })[value] || "";

export function durationLabel(t, job) {
    switch (job?.duration) {
        case "hours":
            return t("workersApp.jobs.duration.hours", "A few hours");
        case "halfDay":
            return t("workersApp.jobs.duration.halfDay", "Half a day");
        case "days":
            return t("workersApp.jobs.duration.daysCount", "{{count}} days", { count: job.days || 2 });
        default:
            return t("workersApp.jobs.duration.day", "One day");
    }
}

/** "Sat 5 Dec · Morning", "As soon as possible", "Flexible date". */
export function whenText(t, job, lang) {
    const day =
        job?.dateMode === "asap"
            ? t("workersApp.jobs.when.asap", "As soon as possible")
            : job?.dateMode === "flexible"
              ? t("workersApp.jobs.when.flexible", "Flexible date")
              : formatDay(job?.date, lang);
    const time = job?.timeOfDay && job.timeOfDay !== "any" ? timeOfDayLabel(t, job.timeOfDay) : "";
    return [day, time].filter(Boolean).join(" · ");
}

export function budgetLabel(t, job, lang) {
    const amount = job?.budget ? `${formatNumber(job.budget, lang)} ${t("workersApp.price.currency", "MAD")}` : "";
    if (job?.budgetType === "day" && amount) return t("workersApp.jobs.budget.day", "{{amount}} / day", { amount });
    if (job?.budgetType === "job" && amount) return t("workersApp.jobs.budget.job", "{{amount}} for the job", { amount });
    return t("workersApp.jobs.budget.quote", "Workers send their price");
}

export const jobMaterialsLabel = (t, value) =>
    ({
        client: t("workersApp.jobs.materials.client", "I provide the materials"),
        worker: t("workersApp.jobs.materials.worker", "The worker brings the materials"),
        discuss: t("workersApp.jobs.materials.discuss", "Materials: to discuss"),
    })[value] || "";

export const durationText = (seconds) => {
    const total = Math.max(0, Math.round(seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
