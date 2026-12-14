// src/native/appLinks.js
//
// Android app only: a link to the website (shared on WhatsApp, in an email,
// an SMS...) opens the app on the same page, when the app is installed.
// Android sends the link here (App Links, see AndroidManifest.xml and
// public/.well-known/assetlinks.json); the app shows the page:
//   https://site/properties/123      -> /properties/123
//   https://site/s/property/123      -> asks the server which page it is
//                                       (a share link), then shows it
// Without the app, the same links keep opening the website.

import { App as CapacitorApp } from "@capacitor/app";

import axiosInstance from "../api/axiosInstance";
import { isNativeApp, siteUrl } from "./platform";
import { appPathFromUrl, shareLinkParts } from "./appLinkPaths";

const siteHosts = () => {
    const hosts = [siteUrl(), ...String(import.meta.env.VITE_APP_LINK_HOSTS || "").split(",")]
        .map((value) => {
            try {
                return new URL(value.trim()).hostname.toLowerCase();
            } catch {
                return value.trim().toLowerCase();
            }
        })
        .filter((host) => host && host !== "localhost");
    return [...new Set(hosts)];
};

async function pagePath(path) {
    const share = shareLinkParts(path);
    if (!share) return path;
    try {
        const { data } = await axiosInstance.get(`/s/${encodeURIComponent(share.type)}/${encodeURIComponent(share.id)}`, {
            params: { format: "json", ...(share.lang ? { lang: share.lang } : {}) },
        });
        return typeof data?.path === "string" && data.path.startsWith("/") ? data.path : "/";
    } catch {
        return "/";
    }
}

let lastUrl = "";
let lastAt = 0;

/** Starts listening. `navigate(path)` shows a page (router.navigate). */
export function setupAppLinks(navigate) {
    if (!isNativeApp()) return () => {};

    const open = async (url) => {
        if (!url) return;
        // Android may give the same link twice (start + event): once is enough.
        if (url === lastUrl && Date.now() - lastAt < 5000) return;
        lastUrl = url;
        lastAt = Date.now();
        const path = appPathFromUrl(url, siteHosts());
        if (!path) return;
        navigate(await pagePath(path));
    };

    // The app was opened by a link while closed...
    CapacitorApp.getLaunchUrl()
        .then((launch) => open(launch?.url))
        .catch(() => {});
    // ...or while already open.
    const listener = CapacitorApp.addListener("appUrlOpen", (event) => open(event?.url));
    return () => {
        Promise.resolve(listener).then((handle) => handle?.remove?.()).catch(() => {});
    };
}
