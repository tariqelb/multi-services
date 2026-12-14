// src/Components/Settings/PushNotificationSettings.jsx
//
// Settings (Android app only): "Notifications on this phone" — turns the push
// notifications of the account on or off (GET/PUT /api/push/preferences),
// and explains how to allow them in Android when they are blocked.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Card, CardContent, CircularProgress, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";

import axiosInstance from "../../api/axiosInstance";
import { isNativeApp } from "../../native/platform";
import { enablePush, pushLastError, pushPermission } from "../../native/pushNotifications";
import SettingHelp from "./SettingHelp";

export default function PushNotificationSettings() {
    const { t } = useTranslation();
    const [enabled, setEnabled] = useState(true);
    const [permission, setPermission] = useState("granted");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const native = isNativeApp();

    useEffect(() => {
        if (!native) return undefined;
        let cancelled = false;
        Promise.all([axiosInstance.get("/push/preferences"), pushPermission()])
            .then(([{ data }, state]) => {
                if (cancelled) return;
                setEnabled(data.enabled !== false);
                setPermission(state);
                if (pushLastError()) setError(pushLastError());
            })
            .catch(() => !cancelled && setError(t("pushSettings.loadError", "Unable to load this setting.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [native, t]);

    if (!native) return null;

    const toggle = async (event) => {
        const next = event.target.checked;
        setSaving(true);
        setError("");
        try {
            if (next && permission !== "granted") {
                const allowed = await enablePush();
                setPermission(allowed ? "granted" : "denied");
            }
            const { data } = await axiosInstance.put("/push/preferences", { enabled: next });
            setEnabled(data.enabled);
        } catch {
            setError(t("pushSettings.saveError", "Unable to save. Try again."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 1 }}>
                    <NotificationsActiveOutlinedIcon color="primary" />
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {t("pushSettings.title", "Notifications on this phone")}
                    </Typography>
                </Stack>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                    {t("pushSettings.description", "Ride and delivery requests, confirmed orders, alerts and messages, even when the app is closed.")}
                </Typography>
                {loading ? (
                    <CircularProgress size={24} />
                ) : (
                    <Stack spacing={1.5}>
                        <FormControlLabel control={<Switch checked={enabled} onChange={toggle} disabled={saving} />} label={enabled ? t("pushSettings.on", "On") : t("pushSettings.off", "Off")} />
                        {enabled && permission === "denied" && (
                            <Alert severity="warning">
                                {t("pushSettings.blocked", "Notifications are blocked for MultiServices on this phone. Open Android Settings → Apps → MultiServices → Notifications and allow them.")}
                            </Alert>
                        )}
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                )}
                <SettingHelp section="push" items={["phone"]} />
            </CardContent>
        </Card>
    );
}
