// src/Apps/Driver/Components/AlertSettings.jsx
// How a taxi driver is alerted of new ride requests:
//   - in the app: notification (always), sound + vibration on this device
//   - system notifications of this device (browser permission)
//   - WhatsApp / SMS when the app is closed (when available for the account)
//   - parcel requests: receive them or not, their notification and ring tone
// hideWithoutProfile: nothing shown for a user who is not a taxi driver (Settings page).

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Collapse, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import Divider from "@mui/material/Divider";

import axiosInstance from "../../../api/axiosInstance";
import { askSystemPermission, playAlertSound, readAlertPrefs, saveAlertPrefs, systemPermission } from "../driverAlerts";
import SettingHelp from "../../../Components/Settings/SettingHelp";
import { SHOW_WHATSAPP_SMS_ALERTS } from "../../../Components/Settings/externalAlerts";

export default function AlertSettings({ defaultOpen = false, hideWithoutProfile = false, sx }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(defaultOpen);
    const [alerts, setAlerts] = useState(null);
    const [channels, setChannels] = useState({ whatsapp: false, sms: false });
    const [sound, setSound] = useState(() => readAlertPrefs().sound);
    const [permission, setPermission] = useState(() => systemPermission());
    const [error, setError] = useState("");
    const [hasProfile, setHasProfile] = useState(null);
    const [acceptsParcels, setAcceptsParcels] = useState(true);
    const [parcelSound, setParcelSound] = useState(() => readAlertPrefs().parcelSound !== false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/driver/me")
            .then(({ data }) => {
                if (cancelled) return;
                setHasProfile(Boolean(data.profile));
                if (!data.profile) return;
                setAlerts(data.profile.alerts);
                setAcceptsParcels(data.profile.acceptsParcels !== false);
                setChannels(data.alertChannels || { whatsapp: false, sms: false });
            })
            .catch(() => !cancelled && setHasProfile(false));
        return () => {
            cancelled = true;
        };
    }, []);

    const save = async (patch) => {
        try {
            setError("");
            setAlerts((current) => ({ ...current, ...patch }));
            const { data } = await axiosInstance.patch("/driver/me/alerts", patch);
            setAlerts(data.alerts);
            if (typeof data.acceptsParcels === "boolean") setAcceptsParcels(data.acceptsParcels);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.alertSettings.failed", "Unable to save your alert settings."));
        }
    };
    const changeSound = (value) => {
        setSound(value);
        saveAlertPrefs({ sound: value });
        if (value) playAlertSound();
        save({ sound: value });
    };
    const changeParcelAlerts = (value) => {
        setParcelSound(value);
        saveAlertPrefs({ parcelSound: value });
        if (value) playAlertSound({ tone: "parcel" });
        save({ parcels: value });
    };
    const changeAcceptsParcels = (value) => {
        setAcceptsParcels(value);
        save({ acceptsParcels: value });
    };
    const allowSystem = async () => setPermission(await askSystemPermission());

    const ready = permission === "granted" && sound;
    if (hideWithoutProfile && !hasProfile) return null;

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", mb: 2.5, ...sx }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => setOpen((value) => !value)}>
                <NotificationsActiveRoundedIcon color={ready ? "success" : "warning"} />
                <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontWeight: 800 }}>{t("driverApp.alertSettings.title", "Request alerts")}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {ready
                            ? t("driverApp.alertSettings.ready", "This device rings and shows a notification for each new request.")
                            : t("driverApp.alertSettings.notReady", "Turn on the sound and the notifications of this device so you never miss a client.")}
                    </Typography>
                </Box>
                <Button size="small">{open ? t("driverApp.alertSettings.close", "Close") : t("driverApp.alertSettings.open", "Settings")}</Button>
            </Stack>

            <Collapse in={open} unmountOnExit>
                <Stack spacing={1.5} sx={{ mt: 2 }}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                        <FormControlLabel control={<Switch checked={sound} onChange={(event) => changeSound(event.target.checked)} />} label={t("driverApp.alertSettings.sound", "Sound and vibration on this device")} />
                        <Button size="small" startIcon={<VolumeUpRoundedIcon />} onClick={() => playAlertSound({ urgent: true })}>
                            {t("driverApp.alertSettings.test", "Test the sound")}
                        </Button>
                    </Stack>

                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                        <Box>
                            <Typography sx={{ fontWeight: 600 }}>{t("driverApp.alertSettings.system", "Notifications of this device")}</Typography>
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                {t("driverApp.alertSettings.systemHint", "Shown even when the app is in the background (browser open).")}
                            </Typography>
                        </Box>
                        {permission === "granted" ? (
                            <Chip color="success" label={t("driverApp.alertSettings.allowed", "Allowed")} />
                        ) : permission === "denied" ? (
                            <Chip color="error" variant="outlined" label={t("driverApp.alertSettings.blocked", "Blocked in the browser settings")} />
                        ) : permission === "unsupported" ? (
                            <Chip variant="outlined" label={t("driverApp.alertSettings.unsupported", "Not available on this browser")} />
                        ) : (
                            <Button variant="contained" size="small" onClick={allowSystem}>{t("driverApp.alertSettings.allow", "Allow notifications")}</Button>
                        )}
                    </Stack>

                    {alerts && (
                        <>
                            {/* WhatsApp / SMS alerts are paused (round 93): shown only if the server turns them back on. */}
                            {SHOW_WHATSAPP_SMS_ALERTS && channels.whatsapp && (
                                <FormControlLabel
                                    disabled={!channels.whatsapp && !alerts.whatsapp}
                                    control={<Switch checked={Boolean(alerts.whatsapp)} onChange={(event) => save({ whatsapp: event.target.checked })} />}
                                    label={
                                        <Box>
                                            <Typography sx={{ fontWeight: 600 }}>{t("driverApp.alertSettings.whatsapp", "WhatsApp message for each new request")}</Typography>
                                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                {channels.whatsapp
                                                    ? t("driverApp.alertSettings.whatsappHint", "Useful when the app is closed. At most one message every 5 minutes.")
                                                    : t("driverApp.alertSettings.whatsappOff", "Needs a verified WhatsApp number (Settings).")}
                                            </Typography>
                                        </Box>
                                    }
                                />
                            )}
                            {SHOW_WHATSAPP_SMS_ALERTS && channels.sms && (
                                <FormControlLabel
                                    disabled={!channels.sms && !alerts.sms}
                                    control={<Switch checked={Boolean(alerts.sms)} onChange={(event) => save({ sms: event.target.checked })} />}
                                    label={
                                        <Box>
                                            <Typography sx={{ fontWeight: 600 }}>{t("driverApp.alertSettings.sms", "SMS for each new request")}</Typography>
                                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                {channels.sms
                                                    ? t("driverApp.alertSettings.smsHint", "Sent only when no WhatsApp message was sent. At most one every 5 minutes.")
                                                    : t("driverApp.alertSettings.smsOff", "Not available for now (needs a verified phone number).")}
                                            </Typography>
                                        </Box>
                                    }
                                />
                            )}
                            <Divider />
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                <Inventory2OutlinedIcon sx={{ color: "#7C3AED" }} />
                                <Typography sx={{ fontWeight: 800 }}>{t("driverApp.alertSettings.parcelsTitle", "Parcel requests")}</Typography>
                            </Stack>
                            <FormControlLabel
                                control={<Switch checked={acceptsParcels} onChange={(event) => changeAcceptsParcels(event.target.checked)} />}
                                label={
                                    <Box>
                                        <Typography sx={{ fontWeight: 600 }}>{t("driverApp.alertSettings.acceptsParcels", "I carry parcels")}</Typography>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                            {t("driverApp.alertSettings.acceptsParcelsHint", "Clients of your city send a parcel with a taxi going that way. Off: you do not receive parcel requests.")}
                                        </Typography>
                                    </Box>
                                }
                            />
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                                <FormControlLabel
                                    disabled={!acceptsParcels}
                                    control={<Switch checked={acceptsParcels && alerts.parcels !== false && parcelSound} onChange={(event) => changeParcelAlerts(event.target.checked)} />}
                                    label={
                                        <Box>
                                            <Typography sx={{ fontWeight: 600 }}>{t("driverApp.alertSettings.parcelAlerts", "Notification and ring tone for parcels")}</Typography>
                                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                {t("driverApp.alertSettings.parcelAlertsHint", "Its own ring tone, different from ride requests. Off: parcels stay in your list, without alert.")}
                                            </Typography>
                                        </Box>
                                    }
                                />
                                <Button size="small" startIcon={<VolumeUpRoundedIcon />} onClick={() => playAlertSound({ urgent: true, tone: "parcel" })} sx={{ flexShrink: 0 }}>
                                    {t("driverApp.alertSettings.testParcel", "Test the parcel tone")}
                                </Button>
                            </Stack>
                        </>
                    )}
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
                <SettingHelp section="taxi" items={["sound", "system", "parcels", "parcelAlerts"]} />
            </Collapse>
        </Paper>
    );
}
