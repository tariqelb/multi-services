// backend/apps/workers/utils/jobValidation.js
//
// Reads the "post a job" form and the worker's reply. Pure functions (tested).

import { OTHER_TRADE, TRADE_IDS, tradeById } from "../data/workerTrades.js";
import {
    ADDRESS_MAX,
    BUDGET_TYPES,
    DATE_MODES,
    DESCRIPTION_MAX,
    DURATIONS,
    JOB_MATERIALS,
    MAX_BUDGET,
    MAX_DAYS,
    MAX_DAYS_AHEAD,
    MAX_WORKERS_NEEDED,
    NEIGHBORHOOD_MAX,
    OPEN_DAYS,
    RESPONSE_DECISIONS,
    RESPONSE_MESSAGE_MAX,
    RESPONSE_PRICE_TYPES,
    TIMES_OF_DAY,
    TITLE_MAX,
} from "./jobOptions.js";
import { cleanText, normalize } from "./workerValidation.js";
import { CUSTOM_TEXT_MAX } from "./workerOptions.js";

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const asNumber = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const number = Number(String(value).replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(number) ? number : NaN;
};

/** Day start (00:00 UTC) of a "YYYY-MM-DD" or ISO date; null when invalid. */
export function dayOf(value) {
    const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(match[3]) ? null : date;
}

const startOfToday = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** When the request stops being open: the day after the job (last day for "several days"), else 30 days. */
export function expiryOf(data, now = new Date()) {
    if (data.dateMode === "date" && data.date) {
        const end = new Date(data.date);
        end.setUTCDate(end.getUTCDate() + (data.duration === "days" ? Math.max(1, data.days || 1) : 1));
        return end;
    }
    const end = new Date(now);
    end.setUTCDate(end.getUTCDate() + OPEN_DAYS);
    return end;
}

export function buildJobRequest(body = {}, now = new Date()) {
    const errors = {};
    const data = {};

    // What
    data.trade = String(body.trade || "").trim();
    if (!data.trade) errors.trade = "Choose the trade you need.";
    else if (data.trade !== OTHER_TRADE && !TRADE_IDS.has(data.trade)) errors.trade = "Unknown trade.";

    data.customTrade = data.trade === OTHER_TRADE ? cleanText(body.customTrade, CUSTOM_TEXT_MAX + 1, { line: true }) : "";
    if (data.trade === OTHER_TRADE && (data.customTrade.length < 3 || data.customTrade.length > CUSTOM_TEXT_MAX)) {
        errors.customTrade = "Type the trade you need (3 to 60 characters).";
    }

    const specialties = new Set((tradeById(data.trade)?.specialties || []).map((specialty) => specialty.id));
    data.specialty = specialties.has(String(body.specialty || "")) ? String(body.specialty) : "";

    data.title = cleanText(body.title, TITLE_MAX + 1, { line: true });
    if (data.title.length < 5) errors.title = "Give your request a short title (at least 5 characters).";
    else if (data.title.length > TITLE_MAX) errors.title = `Up to ${TITLE_MAX} characters.`;

    data.description = cleanText(body.description, DESCRIPTION_MAX + 1);
    if (data.description.length < 10 && !body.hasAudio) errors.description = "Describe the job (or record a voice note).";
    else if (data.description.length > DESCRIPTION_MAX) errors.description = `Up to ${DESCRIPTION_MAX} characters.`;

    // Where
    data.city = cleanText(body.city, 60, { line: true });
    if (!data.city) errors.city = "Choose the city of the job.";
    data.neighborhood = cleanText(body.neighborhood, NEIGHBORHOOD_MAX, { line: true });
    // Private: only the chosen worker(s) see them.
    data.address = cleanText(body.address, ADDRESS_MAX, { line: true });
    data.mapLink = String(body.mapLink || "").trim();
    if (data.mapLink && (!/^https?:\/\//i.test(data.mapLink) || data.mapLink.length > 500)) {
        errors.mapLink = "Paste a Google Maps link (https://…).";
        data.mapLink = "";
    }

    // When
    data.dateMode = pick(String(body.dateMode || ""), DATE_MODES, "date");
    data.date = null;
    if (data.dateMode === "date") {
        const date = dayOf(body.date);
        const today = startOfToday(now);
        const max = new Date(today);
        max.setUTCDate(max.getUTCDate() + MAX_DAYS_AHEAD);
        if (!date) errors.date = "Choose the day of the job.";
        else if (date < today) errors.date = "Choose today or a day in the future.";
        else if (date > max) errors.date = "Choose a day within the next 6 months.";
        else data.date = date;
    }
    data.timeOfDay = pick(String(body.timeOfDay || ""), TIMES_OF_DAY, "any");
    data.duration = pick(String(body.duration || ""), DURATIONS, "day");
    const days = asNumber(body.days);
    data.days = null;
    if (data.duration === "days") {
        if (!Number.isInteger(days) || days < 2 || days > MAX_DAYS) errors.days = `Number of days: 2 to ${MAX_DAYS}.`;
        else data.days = days;
    }

    const workers = asNumber(body.workersNeeded);
    data.workersNeeded = workers === null ? 1 : workers;
    if (!Number.isInteger(data.workersNeeded) || data.workersNeeded < 1 || data.workersNeeded > MAX_WORKERS_NEEDED) {
        errors.workersNeeded = `Workers needed: 1 to ${MAX_WORKERS_NEEDED}.`;
        data.workersNeeded = 1;
    }

    // Budget
    data.budgetType = pick(String(body.budgetType || ""), BUDGET_TYPES, "quote");
    data.budget = null;
    if (data.budgetType !== "quote") {
        const amount = asNumber(body.budget);
        if (amount === null || Number.isNaN(amount) || amount <= 0 || amount > MAX_BUDGET) errors.budget = "Enter your budget in MAD.";
        else data.budget = Math.round(amount);
    }
    data.materials = pick(String(body.materials || ""), JOB_MATERIALS, "discuss");

    data.searchText = normalize([data.title, data.customTrade, data.city, data.neighborhood].filter(Boolean).join(" | "));
    data.expiresAt = expiryOf(data, now);
    return { data, errors };
}

/** A worker's answer: "interested" (message, price, date) or "declined". */
export function buildJobResponse(body = {}, now = new Date()) {
    const errors = {};
    const decision = String(body.decision || "");
    if (!RESPONSE_DECISIONS.includes(decision)) return { errors: { decision: "Choose interested or not for me." }, data: null };
    if (decision === "declined") return { errors, data: { decision } };

    const data = { decision };
    data.message = cleanText(body.message, RESPONSE_MESSAGE_MAX + 1);
    if (data.message.length < 5) errors.message = "Write a short message to the client.";
    else if (data.message.length > RESPONSE_MESSAGE_MAX) errors.message = `Up to ${RESPONSE_MESSAGE_MAX} characters.`;

    const price = asNumber(body.price);
    data.price = null;
    data.priceType = pick(String(body.priceType || ""), RESPONSE_PRICE_TYPES, "job");
    if (price !== null) {
        if (Number.isNaN(price) || price <= 0 || price > MAX_BUDGET) errors.price = "Enter a valid price in MAD.";
        else data.price = Math.round(price);
    }

    data.availableFrom = null;
    if (body.availableFrom) {
        const day = dayOf(body.availableFrom);
        if (!day || day < startOfToday(now)) errors.availableFrom = "Choose today or a day in the future.";
        else data.availableFrom = day;
    }
    return { errors, data };
}

/** Can the client move his request from one status to another? */
export const canMove = (transitions, from, to) => Boolean(transitions[from]?.includes(to));
