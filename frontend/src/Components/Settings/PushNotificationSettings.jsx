// src/Components/Settings/PushNotificationSettings.jsx
//
// Settings (Android app only): "Notifications on this phone" — turns the push
// notifications of the account on or off (GET/PUT /api/push/preferences),
// and explains how to allow them in Android when they are blocked.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Card, CardContent, CircularProgress, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";

import axiosInstance from "../../api/axiosInstance";
import { isNativeApp } from "../../native/platform";
import { enablePush, pushPermission } from "../../native/pushNotifications";

export default function PushNotificationSettings() {
    const { t } = useTranslation();
    const [enabled, setEnabled] = useState(true);
    const [permission, setPermission] = useState("granted");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [testing, setTesting] = useState(false);
    const [test, setTest] = useState(null); // { severity, text }
    const native = isNativeApp();

    useEffect(() => {
        if (!native) return undefined;
        let cancelled = false;
        Promise.all([axiosInstance.get("/push/preferences"), pushPermission()])
            .then(([{ data }, state]) => {
                if (cancelled) return;
                setEnabled(data.enabled !== false);
                setPermission(state);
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

    // Sends a push to my phones and says exactly what happened.
    const sendTest = async () => {
        setTesting(true);
        setTest(null);
        try {
            if (permission !== "granted") {
                const allowed = await enablePush();
                setPermission(allowed ? "granted" : "denied");
                if (!allowed) {
                    setTest({ severity: "warning", text: t("pushSettings.blocked") });
                    return;
                }
            }
            const { data } = await axiosInstance.post("/push/test");
            const sent = (data.results || []).filter((result) => result.ok).length;
            if (!data.configured) setTest({ severity: "error", text: t("pushSettings.test.notConfigured", "The server cannot send notifications yet (Firebase is not set up): {{problem}}", { problem: data.problem }) });
            else if (!data.devices) setTest({ severity: "warning", text: t("pushSettings.test.noDevice", "This phone is not registered yet. Allow notifications, close the app completely, open it again, then try again.") });
            else if (sent) setTest({ severity: "success", text: t("pushSettings.test.sent", "Sent to {{count}} phone(s). Leave the app (Home button): the notification appears in a few seconds.", { count: sent }) + (data.turnedOff ? ` ${t("pushSettings.test.turnedOff", "Note: notifications are turned off above, so real notifications are not sent.")}` : "") });
            else {
                const reason = (data.results || []).map((result) => `${result.code} ${result.message}`.trim()).join(" · ");
                setTest({ severity: "error", text: t("pushSettings.test.failed", "Firebase refused the notification: {{reason}}", { reason }) });
            }
        } catch (requestError) {
            setTest({ severity: "error", text: requestError.response?.data?.message || t("pushSettings.saveError", "Unable to save. Try again.") });
        } finally {
            setTesting(false);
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
                        <Button variant="outlined" startIcon={testing ? <CircularProgress size={16} /> : <SendRoundedIcon />} onClick={sendTest} disabled={testing} sx={{ alignSelf: "flex-start" }}>
                            {t("pushSettings.test.button", "Send me a test notification")}
                        </Button>
                        {test && <Alert severity={test.severity}>{test.text}</Alert>}
                    </Stack>
                )}
            </CardContent>
        </Card>
    );
}
