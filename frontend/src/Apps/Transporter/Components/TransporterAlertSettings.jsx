// src/Apps/Transporter/Components/TransporterAlertSettings.jsx
// How a transporter is told about new requests: app notifications (on the
// account), the ring tone + vibration (this device), system notifications
// (this browser), WhatsApp when the app is closed (when available).
// API: PATCH /api/transporter/me/alerts { requests, sound, whatsapp }
// Shown in Settings (it loads the profile itself; nothing for a user without a
// transporter profile). /setting#transporter-alerts scrolls to it.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";

import axiosInstance from "../../../api/axiosInstance";
import { askSystemPermission, playAlertSound, readAlertPrefs, saveAlertPrefs, systemPermission } from "../transporterAlerts";
import SettingHelp from "../../../Components/Settings/SettingHelp";
import { SHOW_WHATSAPP_SMS_ALERTS } from "../../../Components/Settings/externalAlerts";

const Row = ({ checked, onChange, title, hint, disabled = false }) => (
    <FormControlLabel
        disabled={disabled}
        control={<Switch checked={checked} onChange={(event) => onChange(event.target.checked)} />}
        label={
            <Box>
                <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
                {hint && <Typography variant="caption" sx={{ color: "text.secondary" }}>{hint}</Typography>}
            </Box>
        }
        sx={{ alignItems: "flex-start", "& .MuiSwitch-root": { mt: -0.5 } }}
    />
);

export const ALERTS_ANCHOR = "transporter-alerts";

export default function TransporterAlertSettings({ alerts: initial, whatsappAvailable: whatsappProp = false, onChange, sx }) {
    const { t } = useTranslation();
    const selfLoading = initial === undefined;
    const [hasProfile, setHasProfile] = useState(selfLoading ? null : true);
    const [whatsappAvailable, setWhatsappAvailable] = useState(whatsappProp);
    const [alerts, setAlerts] = useState(initial || { requests: true, sound: true, whatsapp: false });
    const paperRef = useRef(null);

    useEffect(() => {
        if (!selfLoading) return undefined;
        let cancelled = false;
        axiosInstance
            .get("/transporter/me")
            .then(({ data }) => {
                if (cancelled) return;
                setHasProfile(Boolean(data.profile));
                if (data.profile?.alerts) setAlerts(data.profile.alerts);
                setWhatsappAvailable(Boolean(data.alertChannels?.whatsapp));
            })
            .catch(() => !cancelled && setHasProfile(false));
        return () => {
            cancelled = true;
        };
    }, [selfLoading]);

    // Opened from "Alert settings" (/setting#transporter-alerts): scroll to it.
    useEffect(() => {
        if (!hasProfile || window.location.hash !== `#${ALERTS_ANCHOR}`) return undefined;
        // After the rest of Settings has loaded (it moves the card down).
        const timer = setTimeout(() => paperRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 700);
        return () => clearTimeout(timer);
    }, [hasProfile]);
    const [sound, setSound] = useState(() => readAlertPrefs().sound !== false);
    const [permission, setPermission] = useState(systemPermission);
    const [error, setError] = useState("");

    const save = async (patch) => {
        const before = alerts;
        setAlerts({ ...alerts, ...patch });
        try {
            setError("");
            const { data } = await axiosInstance.patch("/transporter/me/alerts", patch);
            setAlerts(data.alerts);
            onChange?.(data.alerts);
        } catch (requestError) {
            setAlerts(before);
            setError(requestError.response?.data?.message || t("transporterApp.alertSettings.failed", "Unable to save your alert settings."));
        }
    };
    const changeSound = (value) => {
        setSound(value);
        saveAlertPrefs({ sound: value });
        if (value) playAlertSound();
    };

    if (!hasProfile) return null;

    return (
        <Paper ref={paperRef} id={ALERTS_ANCHOR} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", scrollMarginTop: 96, ...sx }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                <NotificationsActiveRoundedIcon sx={{ color: "#0891B2" }} />
                <Typography sx={{ fontWeight: 800 }}>{t("transporterApp.alertSettings.titleFull", "Transporter: request alerts")}</Typography>
            </Stack>
            <Stack spacing={1.25}>
                <Row
                    checked={alerts.requests !== false}
                    onChange={(value) => save({ requests: value })}
                    title={t("transporterApp.alertSettings.requests", "Notify me of new requests")}
                    hint={t("transporterApp.alertSettings.requestsHint", "Requests that match your city, vehicle and services. Off: you still see them on the requests page.")}
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                    <Row checked={sound} onChange={changeSound} title={t("transporterApp.alertSettings.sound", "Ring tone and vibration on this device")} />
                    <Button size="small" startIcon={<VolumeUpRoundedIcon />} onClick={() => playAlertSound({ urgent: true })} sx={{ flexShrink: 0 }}>
                        {t("transporterApp.alertSettings.test", "Test the ring tone")}
                    </Button>
                </Stack>
                {/* WhatsApp alerts are paused (round 93): shown only if the server turns them back on. */}
                {SHOW_WHATSAPP_SMS_ALERTS && whatsappAvailable && (
                    <Row
                        checked={Boolean(alerts.whatsapp)}
                        disabled={!whatsappAvailable}
                        onChange={(value) => save({ whatsapp: value })}
                        title={t("transporterApp.alertSettings.whatsapp", "WhatsApp message for each new request")}
                        hint={
                            whatsappAvailable
                                ? t("transporterApp.alertSettings.whatsappHint", "Useful when the app is closed. At most one message every 5 minutes.")
                                : t("transporterApp.alertSettings.whatsappOff", "Verify your WhatsApp number in Settings to turn it on.")
                        }
                    />
                )}
                {permission !== "granted" && permission !== "unsupported" && (
                    <Alert
                        severity="info"
                        action={
                            permission === "default" ? (
                                <Button color="inherit" size="small" onClick={async () => setPermission(await askSystemPermission())}>
                                    {t("transporterApp.alertSettings.allow", "Allow")}
                                </Button>
                            ) : null
                        }
                    >
                        {permission === "denied"
                            ? t("transporterApp.alertSettings.blocked", "Notifications are blocked in your browser settings.")
                            : t("transporterApp.alertSettings.system", "Allow notifications to be told even when this tab is in the background.")}
                    </Alert>
                )}
                {error && <Alert severity="error">{error}</Alert>}
            </Stack>
            <SettingHelp section="transporter" items={["requests", "sound"]} />
        </Paper>
    );
}
