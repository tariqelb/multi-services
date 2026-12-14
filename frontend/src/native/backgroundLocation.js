// src/native/backgroundLocation.js
//
// Android app only: keeps sending the position while the phone is locked or
// the app is in the background, for the jobs that need it:
//   - "driverOnline"  taxi driver online: nearby ride requests first
//   - "ride"          chosen driver during a ride: the client follows the taxi
//   - "courier"       delivery man available and shown on the map
// Android shows a permanent "MultiServices is using your location" notification
// while a job is on (required by Android for background location).
//
// Pages turn jobs on/off with startLocationJob / stopLocationJob. Jobs are kept
// in localStorage, so they restart when the app is opened again. The server
// can end a job (driver offline, ride finished, delivery man unavailable).
// On the website nothing here runs: the pages keep their own browser position.
//
// Plugin: @capacitor-community/background-geolocation (native side). It is
// used through registerPlugin, so the website needs nothing.

import { CapacitorHttp, registerPlugin } from "@capacitor/core";

import axiosInstance, { getVisitorId } from "../api/axiosInstance";
import { getAuthToken } from "../api/authToken";
import { isNativeApp } from "./platform";

const BackgroundGeolocation = registerPlugin("BackgroundGeolocation");
const STORE_KEY = "multiservices.locationJobs";

// Android slows down the web page's own requests after ~5 minutes in the
// background: in the app, positions go through Capacitor's native HTTP.
// Same answer shape as axios ({ data }, errors with error.response.status).
async function patch(path, body) {
    if (!isNativeApp()) return axiosInstance.patch(path, body);
    const base = String(import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
    const token = getAuthToken();
    const response = await CapacitorHttp.request({
        method: "PATCH",
        url: `${base}${path}`,
        headers: {
            "Content-Type": "application/json",
            "X-Visitor-Id": getVisitorId(),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        data: body,
    });
    if (response.status >= 400) {
        const error = new Error(`HTTP ${response.status}`);
        error.response = { status: response.status, data: response.data || {} };
        throw error;
    }
    return { data: response.data || {} };
}

const meters = (a, b) => {
    const rad = (value) => (value * Math.PI) / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

// Client errors (4xx) mean the job is over; network errors are retried.
const isOver = (error) => {
    const status = error?.response?.status;
    return Boolean(status && status >= 400 && status < 500 && status !== 429);
};

/**
 * Each job: how often it sends (everyMs, or sooner after minMeters),
 * never more than once per minGapMs, and what it sends.
 * send() resolves false when the server says the job is over.
 */
export const LOCATION_JOBS = {
    driverOnline: {
        everyMs: 4 * 60 * 1000,
        minMeters: 300,
        minGapMs: 20 * 1000,
        send: (point) =>
            patch("/driver/me/online", { keepAlive: true, location: { lat: point.lat, lng: point.lng } })
                .then(({ data }) => data.online !== false)
                .catch((error) => !isOver(error)),
    },
    ride: {
        everyMs: 10 * 1000,
        minMeters: 50,
        minGapMs: 4 * 1000,
        send: (point, job) =>
            patch(`/driver/requests/${job.requestId}/location`, point)
                .then(() => true)
                .catch((error) => !(error?.response?.data?.code === "NOT_LIVE" || isOver(error))),
    },
    courier: {
        everyMs: 3 * 60 * 1000,
        minMeters: 500,
        minGapMs: 30 * 1000,
        send: (point) =>
            patch("/courier/me/location", { lat: point.lat, lng: point.lng })
                .then(({ data }) => data.saved !== false)
                .catch((error) => !isOver(error)),
    },
};

/** Pure: should this job send this point now? (tested) */
export function shouldSend(definition, last, point, now) {
    if (!last) return true;
    const elapsed = now - last.at;
    if (elapsed < definition.minGapMs) return false;
    return elapsed >= definition.everyMs || meters(last.point, point) >= definition.minMeters;
}

const readJobs = () => {
    try {
        return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {};
    } catch {
        return {};
    }
};
const writeJobs = (jobs) => {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(jobs));
    } catch {
        /* private mode: jobs only live until the app closes */
    }
};

let jobs = {};
let watcherId = null;
let starting = null;
let status = "off"; // off | starting | on | denied | error
let lastPoint = null;
const lastSent = {};
const sending = {};
const listeners = new Set();

const notify = () => listeners.forEach((listener) => listener(getLocationStatus()));
const setStatus = (next) => {
    status = next;
    notify();
};

/** { status, jobs: ["driverOnline", ...], lastPoint } */
export function getLocationStatus() {
    return { status, jobs: Object.keys(jobs), lastPoint };
}

/** Listen to status changes. Returns the unsubscribe function. */
export function onLocationStatus(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

async function sendJob(name, point, force = false) {
    const job = jobs[name];
    const definition = LOCATION_JOBS[name];
    if (!job || !definition || sending[name]) return;
    const now = Date.now();
    if (!force && !shouldSend(definition, lastSent[name], point, now)) return;
    sending[name] = true;
    lastSent[name] = { at: now, point };
    try {
        const keep = await definition.send(point, job);
        if (!keep) await stopLocationJob(name);
    } finally {
        sending[name] = false;
    }
}

function onLocation(location, error) {
    if (error) {
        if (error.code === "NOT_AUTHORIZED") setStatus("denied");
        return;
    }
    if (!location) return;
    lastPoint = { lat: location.latitude, lng: location.longitude, heading: Number.isFinite(location.bearing) ? location.bearing : null };
    if (status !== "on") setStatus("on");
    Object.keys(jobs).forEach((name) => sendJob(name, lastPoint));
}

async function startWatcher() {
    if (watcherId || starting) return starting;
    setStatus("starting");
    starting = (async () => {
        try {
            // Never resolve a promise with the plugin itself (see pushNotifications.js):
            // only its methods are awaited here.
            watcherId = await BackgroundGeolocation.addWatcher(
                {
                    backgroundTitle: "MultiServices",
                    backgroundMessage: "Sharing your position for your requests and rides.",
                    requestPermissions: true,
                    stale: false,
                    distanceFilter: 30,
                },
                onLocation
            );
        } catch (error) {
            watcherId = null;
            setStatus(error?.code === "NOT_AUTHORIZED" ? "denied" : "error");
        } finally {
            starting = null;
        }
    })();
    return starting;
}

async function stopWatcher() {
    if (starting) await starting;
    if (!watcherId) return;
    const id = watcherId;
    watcherId = null;
    try {
        await BackgroundGeolocation.removeWatcher({ id });
    } catch {
        /* already stopped */
    }
    setStatus("off");
}

// A parked driver sends no new position: still refresh "last seen" sometimes.
let keepAliveTimer = null;
const startKeepAlive = () => {
    if (keepAliveTimer) return;
    keepAliveTimer = setInterval(() => {
        if (lastPoint) Object.keys(jobs).forEach((name) => sendJob(name, lastPoint));
    }, 60 * 1000);
};
const stopKeepAlive = () => {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
};

/**
 * Turn a job on (Android app only; does nothing on the website).
 * startLocationJob("ride", { requestId })
 */
export async function startLocationJob(name, data = {}) {
    if (!isNativeApp() || !LOCATION_JOBS[name]) return;
    const same = jobs[name] && JSON.stringify(jobs[name]) === JSON.stringify(data);
    jobs = { ...jobs, [name]: data };
    writeJobs(jobs);
    if (!same) delete lastSent[name];
    notify();
    await startWatcher();
    startKeepAlive();
    if (lastPoint) sendJob(name, lastPoint, !same);
}

/** The data of a job that is on (or null). */
export function locationJob(name) {
    return jobs[name] || null;
}

/** Turn a job off. The location stops (and the notification goes) when no job is left. */
export async function stopLocationJob(name) {
    if (!jobs[name]) return;
    const rest = { ...jobs };
    delete rest[name];
    jobs = rest;
    writeJobs(jobs);
    delete lastSent[name];
    notify();
    if (!Object.keys(jobs).length) {
        stopKeepAlive();
        await stopWatcher();
    }
}

/** App opened (signed in): restart the jobs that were on. */
export async function resumeLocationJobs() {
    if (!isNativeApp()) return;
    jobs = readJobs();
    if (Object.keys(jobs).length) {
        await startWatcher();
        startKeepAlive();
    }
}

/** Sign out: stop everything. */
export async function stopAllLocationJobs() {
    jobs = {};
    writeJobs(jobs);
    stopKeepAlive();
    await stopWatcher();
}

/** Opens the app's Android settings (location refused). */
export function openLocationSettings() {
    return BackgroundGeolocation.openSettings().catch(() => {});
}
