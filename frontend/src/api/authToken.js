// src/api/authToken.js
//
// The login token (also sent by the API as a cookie). The API is on another
// site than the frontend, and incognito windows, Safari and Brave block the
// cookies of other sites: the token is then sent in the Authorization header.
// Kept in localStorage, or in memory when storage is blocked.

const KEY = "authToken";
let memoryToken = null;

export function getAuthToken() {
    try {
        return localStorage.getItem(KEY) || memoryToken;
    } catch {
        return memoryToken;
    }
}

export function setAuthToken(token) {
    memoryToken = token || null;
    try {
        if (token) localStorage.setItem(KEY, token);
        else localStorage.removeItem(KEY);
    } catch {
        // storage blocked: memory only
    }
}

export const clearAuthToken = () => setAuthToken(null);
