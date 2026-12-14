// src/native/nativeSetup.js
//
// Android app only (nothing happens on the website):
// - status bar: like the top bar of the app (white, or dark in dark mode);
// - splash screen: hidden as soon as the app has drawn its first screen;
// - phone back button: closes an open window / menu first, else goes back
//   one page; on the home page a first press says "Press back again to
//   leave", a second press (within 2 s) puts the app in the background (it
//   does not close it, so request alerts and location sharing keep working).

import i18n from "../i18n";
import { isNativeApp } from "./platform";

/** Small message at the bottom of the screen (no React needed). */
function toast(text) {
    document.getElementById("ms-native-toast")?.remove();
    const element = document.createElement("div");
    element.id = "ms-native-toast";
    element.setAttribute("role", "status");
    element.textContent = text;
    element.style.cssText =
        "position:fixed;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:4000;" +
        "background:rgba(17,24,39,.92);color:#fff;padding:10px 18px;border-radius:999px;font:500 14px/1.3 system-ui,sans-serif;" +
        "max-width:85vw;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)";
    document.body.appendChild(element);
    setTimeout(() => element.remove(), 2000);
}

let backPressedAt = 0;

/** Closes the top open MUI window, menu or drawer. True if one was open. */
function closeTopOverlay() {
    const open = [...document.querySelectorAll(".MuiModal-root")].filter((element) => !element.classList.contains("MuiModal-hidden") && element.getAttribute("aria-hidden") !== "true");
    const top = open.at(-1);
    if (!top) return false;
    // MUI closes its windows on Escape: send it from inside the window.
    const target = top.contains(document.activeElement) ? document.activeElement : top.querySelector("[tabindex]") || top;
    target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }));
    return true;
}

/** Status bar like the top bar: white with dark icons, or dark with light icons. */
export async function updateStatusBar(mode, plugin) {
    if (!isNativeApp()) return;
    try {
        const { StatusBar, Style } = plugin || (await import("@capacitor/status-bar"));
        const dark = mode === "dark";
        await StatusBar.setBackgroundColor({ color: dark ? "#111827" : "#FFFFFF" });
        await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    } catch {
        // Not available on some Android versions.
    }
}

export async function setupNativeApp() {
    if (!isNativeApp()) return;

    const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
        import("@capacitor/app"),
        import("@capacitor/status-bar"),
        import("@capacitor/splash-screen"),
    ]);

    // Status bar: above the app (not over it), colored like the top bar.
    try {
        await StatusBar.setOverlaysWebView({ overlay: false });
    } catch {
        // Not available on some Android versions: the default bar stays.
    }
    await updateStatusBar(document.documentElement.classList.contains("dark") ? "dark" : "light", { StatusBar, Style });

    // Back button.
    App.addListener("backButton", ({ canGoBack }) => {
        if (closeTopOverlay()) return;
        if (canGoBack && window.location.pathname !== "/") {
            window.history.back();
            return;
        }
        // Home page: press twice to leave.
        if (Date.now() - backPressedAt < 2000) {
            backPressedAt = 0;
            App.minimizeApp();
        } else {
            backPressedAt = Date.now();
            toast(i18n.t("nativeApp.backAgain", "Press back again to leave"));
        }
    });

    // Splash screen: hide once the first screen is drawn.
    requestAnimationFrame(() => {
        setTimeout(() => SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {}), 150);
    });
}
