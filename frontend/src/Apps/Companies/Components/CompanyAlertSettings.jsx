// src/Apps/Companies/Components/CompanyAlertSettings.jsx
// How a company is told about new quote requests and appointments: app
// notifications (on the account), the ring tone + vibration (this device),
// system notifications (this browser), WhatsApp when the app is closed.
// API: PATCH /api/company/me/alerts { quotes, appointments, sound, whatsapp }
// Shown in Settings (it loads the page itself; nothing for a user without a
// company page). /setting#company-alerts scrolls to it.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";

import axiosInstance from "../../../api/axiosInstance";
import { askSystemPermission, playAlertSound, readAlertPrefs, saveAlertPrefs, systemPermission } from "../companyAlerts";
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

export const ALERTS_ANCHOR = "company-alerts";

export default function CompanyAlertSettings({ alerts: initial, whatsappAvailable: whatsappProp = false, onChange, sx }) {
    const { t } = useTranslation();
    const selfLoading = initial === undefined;
    const [hasProfile, setHasProfile] = useState(selfLoading ? null : true);
    const [whatsappAvailable, setWhatsappAvailable] = useState(whatsappProp);
    const [alerts, setAlerts] = useState(initial || { quotes: true, appointments: true, sound: true, whatsapp: false });
    const paperRef = useRef(null);

    useEffect(() => {
        if (!selfLoading) return undefined;
        let cancelled = false;
        axiosInstance
            .get("/company/me")
            .then(({ data }) => {
                if (cancelled) return;
                setHasProfile(Boolean(data.company));
                if (data.company?.alerts) setAlerts(data.company.alerts);
                setWhatsappAvailable(Boolean(data.alertChannels?.whatsapp));
            })
            .catch(() => !cancelled && setHasProfile(false));
        return () => {
            cancelled = true;
        };
    }, [selfLoading]);

    // Opened from "Alert settings" (/setting#company-alerts): scroll to it.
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
            const { data } = await axiosInstance.patch("/company/me/alerts", patch);
            setAlerts(data.alerts);
            onChange?.(data.alerts);
        } catch (requestError) {
            setAlerts(before);
            setError(requestError.response?.data?.message || t("companyApp.alertSettings.failed", "Unable to save your alert settings."));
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
                <NotificationsActiveRoundedIcon sx={{ color: "#7C3AED" }} />
                <Typography sx={{ fontWeight: 800 }}>{t("companyApp.alertSettings.titleFull", "Services & Companies: alerts")}</Typography>
            </Stack>
            <Stack spacing={1.25}>
                <Row
                    checked={alerts.quotes !== false}
                    onChange={(value) => save({ quotes: value })}
                    title={t("companyApp.alertSettings.quotes", "Notify me of new quote requests")}
                    hint={t("companyApp.alertSettings.quotesHint", "Requests of your category and cities. Off: you still see them on the quote requests page.")}
                />
                <Row
                    checked={alerts.appointments !== false}
                    onChange={(value) => save({ appointments: value })}
                    title={t("companyApp.alertSettings.appointments", "Notify me of new appointments")}
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                    <Row checked={sound} onChange={changeSound} title={t("companyApp.alertSettings.sound", "Ring tone and vibration on this device")} />
                    <Button size="small" startIcon={<VolumeUpRoundedIcon />} onClick={() => playAlertSound({ urgent: true })} sx={{ flexShrink: 0 }}>
                        {t("companyApp.alertSettings.test", "Test the ring tone")}
                    </Button>
                </Stack>
                {/* WhatsApp alerts are paused (round 93): shown only if the server turns them back on. */}
                {SHOW_WHATSAPP_SMS_ALERTS && whatsappAvailable && (
                    <Row
                        checked={Boolean(alerts.whatsapp)}
                        disabled={!whatsappAvailable}
                        onChange={(value) => save({ whatsapp: value })}
                        title={t("companyApp.alertSettings.whatsapp", "WhatsApp message for each new quote request")}
                        hint={
                            whatsappAvailable
                                ? t("companyApp.alertSettings.whatsappHint", "Useful when the app is closed. At most one message every 10 minutes.")
                                : t("companyApp.alertSettings.whatsappOff", "Verify your WhatsApp number in Settings to turn it on.")
                        }
                    />
                )}
                {permission !== "granted" && permission !== "unsupported" && (
                    <Alert
                        severity="info"
                        action={
                            permission === "default" ? (
                                <Button color="inherit" size="small" onClick={async () => setPermission(await askSystemPermission())}>
                                    {t("companyApp.alertSettings.allow", "Allow")}
                                </Button>
                            ) : null
                        }
                    >
                        {permission === "denied"
                            ? t("companyApp.alertSettings.blocked", "Notifications are blocked in your browser settings.")
                            : t("companyApp.alertSettings.system", "Allow notifications to be told even when this tab is in the background.")}
                    </Alert>
                )}
                {error && <Alert severity="error">{error}</Alert>}
            </Stack>
        </Paper>
    );
}
