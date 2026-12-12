// src/Components/LoginAndSignUp/afterLogin.js
//
// A visitor who opens a page while signed out (a listing shared on WhatsApp,
// for example) is sent to the login page; after signing in (or signing up
// and verifying), they land back on that page instead of the home page.

const KEY = "multiservices.afterLogin";

const isSafePath = (path) => typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/login");

/** Remembers the page to open after signing in. */
export function rememberAfterLogin(path) {
    try {
        if (isSafePath(path) && path !== "/") sessionStorage.setItem(KEY, path);
    } catch {
        // Private mode: the visitor simply lands on the home page.
    }
}

/** The page to open after signing in ("/" by default); forgets it. */
export function takeAfterLogin() {
    try {
        const path = sessionStorage.getItem(KEY);
        sessionStorage.removeItem(KEY);
        return isSafePath(path) ? path : "/";
    } catch {
        return "/";
    }
}
