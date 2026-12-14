// src/native/OfflineScreen.jsx
// No internet connection:
//   - Android app: a full screen "No internet" with a Retry button (the app
//     cannot do much offline, and it is clearer than errors on every page);
//   - website: a small bar at the bottom (the page stays readable).
// It goes away by itself when the connection is back.

import { useEffect, useState } from "react";
import { Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import WifiOffRoundedIcon from "@mui/icons-material/WifiOffRounded";
import { useTranslation } from "react-i18next";

import { isNativeApp } from "./platform";

const API = String(import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

/** True when the server answers (any answer counts: the network works). */
async function reachable() {
    if (!navigator.onLine) return false;
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        // "no-cors": any answer of the server counts, even without CORS headers.
        await fetch(`${API}/`, { method: "GET", mode: "no-cors", cache: "no-store", signal: controller.signal });
        clearTimeout(timer);
        return true;
    } catch {
        return false;
    }
}

export default function OfflineScreen() {
    const { t } = useTranslation();
    const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
    const [checking, setChecking] = useState(false);

    useEffect(() => {
        const goOffline = () => setOffline(true);
        const goOnline = () => setOffline(false);
        window.addEventListener("offline", goOffline);
        window.addEventListener("online", goOnline);
        return () => {
            window.removeEventListener("offline", goOffline);
            window.removeEventListener("online", goOnline);
        };
    }, []);

    const retry = async () => {
        setChecking(true);
        const ok = await reachable();
        setChecking(false);
        if (ok) {
            setOffline(false);
            window.location.reload(); // fresh data on the page
        }
    };

    if (!offline) return null;

    if (!isNativeApp()) {
        return (
            <Paper
                role="status"
                elevation={6}
                sx={{ position: "fixed", left: 12, right: 12, bottom: 12, zIndex: 2000, px: 2, py: 1.25, borderRadius: 3, display: "flex", alignItems: "center", gap: 1.5, bgcolor: "grey.900", color: "#fff" }}
            >
                <WifiOffRoundedIcon fontSize="small" />
                <Typography variant="body2" sx={{ flex: 1 }}>{t("offline.bar", "No internet connection. Some actions will not work until it is back.")}</Typography>
            </Paper>
        );
    }

    return (
        <Box
            role="alertdialog"
            aria-live="assertive"
            sx={{ position: "fixed", inset: 0, zIndex: 3000, bgcolor: "background.default", display: "grid", placeItems: "center", p: 3, textAlign: "center" }}
        >
            <Box sx={{ maxWidth: 360 }}>
                <Box sx={{ width: 88, height: 88, borderRadius: "50%", bgcolor: "action.hover", display: "grid", placeItems: "center", mx: "auto", mb: 2 }}>
                    <WifiOffRoundedIcon sx={{ fontSize: 44, color: "text.secondary" }} />
                </Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("offline.title", "No internet connection")}</Typography>
                <Typography sx={{ color: "text.secondary", mt: 1, mb: 3 }}>
                    {t("offline.text", "Check your mobile data or Wi-Fi. The app comes back by itself when the connection returns.")}
                </Typography>
                <Button variant="contained" size="large" onClick={retry} disabled={checking} startIcon={checking ? <CircularProgress size={18} color="inherit" /> : null} sx={{ minWidth: 180 }}>
                    {t("offline.retry", "Retry")}
                </Button>
            </Box>
        </Box>
    );
}
