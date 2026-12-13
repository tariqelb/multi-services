// backend/apps/main/services/push/fcm.js
//
// Sends push notifications with Firebase Cloud Messaging (HTTP v1 API),
// without the firebase-admin package: the service account signs a short
// token (JWT, RS256) exchanged for a Google access token, kept ~1 hour.
//
// Configuration (back4app environment variables), one of:
//   FIREBASE_SERVICE_ACCOUNT = the whole service-account JSON (or base64 of it)
//   or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY
//   or, when a host limits the length of a variable, the key in pieces:
//   FIREBASE_PRIVATE_KEY_1, FIREBASE_PRIVATE_KEY_2, ... (joined in order;
//   the "BEGIN/END PRIVATE KEY" lines and line breaks may be left out)
// Without them, pushes are skipped (the app still works).

import crypto from "node:crypto";

const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

let cachedAccess = null; // { token, expiresAt }
let cachedCredentials;

function parseServiceAccount(raw) {
    const text = String(raw || "").trim();
    if (!text) return null;
    try {
        return JSON.parse(text.startsWith("{") ? text : Buffer.from(text, "base64").toString("utf8"));
    } catch {
        console.error("[Push] FIREBASE_SERVICE_ACCOUNT is not valid JSON (or base64 JSON).");
        return null;
    }
}

/** FIREBASE_PRIVATE_KEY_1, _2, ... joined in order ("" when none). */
function joinKeyParts(env) {
    const parts = [];
    for (let index = 1; index <= 20 && env[`FIREBASE_PRIVATE_KEY_${index}`]; index += 1) parts.push(String(env[`FIREBASE_PRIVATE_KEY_${index}`]).trim());
    return parts.join("");
}

/**
 * A PEM key from what was pasted: "\n" typed as two characters, quotes, or
 * only the base64 body (no BEGIN/END lines, no line breaks). Pure.
 */
export function normalizePrivateKey(value) {
    let key = String(value || "").trim().replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
    if (!key) return "";
    if (!key.includes("PRIVATE KEY")) {
        const body = key.replace(/\s+/g, "");
        key = `-----BEGIN PRIVATE KEY-----\n${body.match(/.{1,64}/g).join("\n")}\n-----END PRIVATE KEY-----\n`;
    }
    return key;
}

/** { projectId, clientEmail, privateKey } or null when push is not configured. */
export function firebaseCredentials(env = process.env) {
    if (env === process.env && cachedCredentials !== undefined) return cachedCredentials;
    const account = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT);
    const credentials = {
        projectId: account?.project_id || env.FIREBASE_PROJECT_ID || "",
        clientEmail: account?.client_email || env.FIREBASE_CLIENT_EMAIL || "",
        privateKey: normalizePrivateKey(account?.private_key || env.FIREBASE_PRIVATE_KEY || joinKeyParts(env)),
    };
    const result = credentials.projectId && credentials.clientEmail && credentials.privateKey.includes("PRIVATE KEY") ? credentials : null;
    if (env === process.env) cachedCredentials = result;
    return result;
}

export const isPushConfigured = () => Boolean(firebaseCredentials());

const base64url = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");

/** The signed request for a Google access token. Pure. */
export function signedAssertion({ clientEmail, privateKey }, now = Math.floor(Date.now() / 1000)) {
    const unsigned = `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url({ iss: clientEmail, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
    const signature = crypto.createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url");
    return `${unsigned}.${signature}`;
}

async function accessToken(credentials) {
    if (cachedAccess && cachedAccess.expiresAt > Date.now() + 60_000) return cachedAccess.token;
    const response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signedAssertion(credentials) }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) throw new Error(`Google token refused: ${data.error_description || data.error || response.status}`);
    cachedAccess = { token: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
    return cachedAccess.token;
}

const clip = (value, max) => {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

// New requests for taxi drivers, delivery men and transporters (and "your
// price was accepted"): Android channel "requests", which rings with the
// app's ring tone (res/raw/ride_request.wav) even when the app is closed.
export const RINGING_TYPES = new Set([
    "driver_ride_request",
    "driver_parcel_request",
    "driver_offer_accepted",
    "driver_ride_near",
    "delivery_request",
    "delivery_offer_accepted",
    "transport_request",
    "transport_offer_accepted",
]);

/** Android channel of a notification type. Pure. */
export const channelFor = (type) => (RINGING_TYPES.has(String(type || "")) ? "requests" : "default");

/** The colored logo of the website (https://<site>/icons/notification-logo.png), or "". */
export function notificationLogoUrl(env = process.env) {
    const site = String(env.FRONTEND_URL || env.FRONTEND_URLS || "").split(",").map((item) => item.trim()).find(Boolean);
    return site ? `${site.replace(/\/+$/, "")}/icons/notification-logo.png` : "";
}

/** The FCM message for one phone. Pure. data values must be strings. */
export function buildMessage(token, { title, body, link = "", data = {}, image = "" }) {
    const ringing = channelFor(data.type) === "requests";
    const stringData = Object.fromEntries(
        Object.entries({ ...data, link }).filter(([, value]) => value !== undefined && value !== null).map(([key, value]) => [key, typeof value === "string" ? value : JSON.stringify(value)]),
    );
    return {
        message: {
            token,
            notification: { title: clip(title, 120) || "MultiServices", body: clip(body, 240) },
            data: stringData,
            android: {
                priority: "HIGH",
                notification: {
                    ...(ringing
                        ? { channel_id: "requests", icon: "ic_stat_notify", color: "#2563EB", sound: "ride_request", default_vibrate_timings: true, notification_priority: "PRIORITY_MAX", visibility: "PUBLIC" }
                        : { channel_id: "default", icon: "ic_stat_notify", color: "#2563EB", sound: "default" }),
                    // The colored logo, shown on the right of the notification
                    // (the small icon on the left is always white on Android).
                    ...(image ? { image } : {}),
                },
            },
        },
    };
}

/**
 * Sends to one phone. Returns { ok, invalidToken }.
 * invalidToken: the app was uninstalled or the token expired (delete it).
 */
export async function sendToToken(token, payload) {
    const credentials = firebaseCredentials();
    if (!credentials) return { ok: false, invalidToken: false, skipped: true };
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${credentials.projectId}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await accessToken(credentials)}`, "Content-Type": "application/json" },
        body: JSON.stringify(buildMessage(token, payload)),
    });
    if (response.ok) return { ok: true, invalidToken: false };
    const error = (await response.json().catch(() => ({})))?.error || {};
    const code = (error.details || []).map((detail) => detail.errorCode).find(Boolean) || error.status || "";
    const invalidToken = response.status === 404 || ["UNREGISTERED", "NOT_FOUND"].includes(code) || (code === "INVALID_ARGUMENT" && /token/i.test(error.message || ""));
    if (!invalidToken) console.error("[Push] FCM refused:", response.status, code, error.message || "");
    return { ok: false, invalidToken };
}
