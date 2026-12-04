// src/api/axiosInstance.js

import axios from "axios";

// Online, the API is called on the site's own address (/api, forwarded to
// the backend by vercel.json). The login cookie is then a first-party cookie:
// it works in incognito windows, Safari, Brave and Firefox, which block
// cookies of other sites. VITE_API_PROXY=false calls VITE_API_URL directly.
const API_BASE_URL = import.meta.env.PROD && import.meta.env.VITE_API_PROXY !== "false" ? "/api" : import.meta.env.VITE_API_URL || "/api";

const axiosInstance = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
});

// -----------------------------------------------------------------------------
// Anonymous visitor ID
// -----------------------------------------------------------------------------
// Same localStorage key as VisitTracker, so visits, property clicks and
// external clicks are all attributed to the same device.
// The logged-in user is NOT sent from here: the backend reads it securely
// from the auth cookie (req.user). A user ID header could be spoofed.

export const VISITOR_ID_KEY = "marketplace_visitor_id";

const createVisitorId = () => {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    // Fallback for older browsers / non-HTTPS contexts.
    return `${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`;
};

let memoryVisitorId = null;

export function getVisitorId() {
    try {
        let visitorId = localStorage.getItem(VISITOR_ID_KEY);

        if (!visitorId) {
            visitorId = createVisitorId();
            localStorage.setItem(VISITOR_ID_KEY, visitorId);
        }

        return visitorId;
    } catch {
        // localStorage blocked (private mode, strict privacy settings).
        memoryVisitorId = memoryVisitorId || createVisitorId();
        return memoryVisitorId;
    }
}

// Attach the visitor ID to every API request.
axiosInstance.interceptors.request.use((config) => {
    config.headers = config.headers || {};
    config.headers["X-Visitor-Id"] = getVisitorId();

    return config;
});

// -----------------------------------------------------------------------------
// Authentication handling
// -----------------------------------------------------------------------------

// Requests that should never trigger an automatic login redirect.
const AUTH_REQUESTS = [
    "/auth/login",
    "/auth/signup",
    "/auth/verify-email",
    "/auth/resend-code",
];

// Background tracking requests must never kick a visitor to /login.
const TRACKING_REQUESTS = [
    "/property/dashboard/visits/heartbeat",
    "/property/dashboard/visits/end",
    "/click",
    "/property/dashboard/property-contacts",
    "/listing-contacts",
];

const matchesAny = (requestUrl = "", paths = []) =>
    paths.some((path) => requestUrl.includes(path));

// Redirect to login when authentication expires or is invalid.
axiosInstance.interceptors.response.use(
    (response) => response,

    (error) => {
        const status = error.response?.status;
        const requestUrl = error.config?.url || "";

        // Suspended by an administrator during the session.
        if (
            status === 403 &&
            error.response?.data?.code === "ACCOUNT_SUSPENDED" &&
            window.location.pathname !== "/login"
        ) {
            try {
                sessionStorage.setItem(
                    "accountSuspended",
                    error.response.data.reason || ""
                );
            } catch {
                // ignore: the login page then shows the generic message
            }

            window.location.replace("/login");
            return Promise.reject(error);
        }

        if (
            status === 401 &&
            !matchesAny(requestUrl, AUTH_REQUESTS) &&
            !matchesAny(requestUrl, TRACKING_REQUESTS) &&
            window.location.pathname !== "/login"
        ) {
            console.warn(
                "[Auth] Session expired or authentication invalid. Redirecting to login."
            );

            // Redirect the user and prevent them from returning
            // to a page that requires authentication.
            window.location.replace("/login");
        }

        return Promise.reject(error);
    }
);

export default axiosInstance;
