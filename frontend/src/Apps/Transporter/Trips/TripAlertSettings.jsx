// src/Apps/Transporter/Trips/TripAlertSettings.jsx
// Route alerts of return trips (Settings, every user): "tell me when a truck
// goes from Agadir to Rabat". A notification arrives as soon as a transporter
// posts a trip on that way. /setting#trip-alerts scrolls to it.
// API: GET/POST /api/transporter/trips/alerts, PATCH/DELETE /api/transporter/trips/alerts/:id

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, IconButton, Paper, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import { cityName, langOf } from "../transporterFormat";
import SettingHelp from "../../../Components/Settings/SettingHelp";

export const TRIP_ALERTS_ANCHOR = "trip-alerts";

export default function TripAlertSettings({ sx }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [alerts, setAlerts] = useState(null);
    const [from, setFrom] = useState(null);
    const [to, setTo] = useState(null);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const paperRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/transporter/trips/alerts")
            .then(({ data }) => !cancelled && setAlerts(data.alerts || []))
            .catch(() => !cancelled && setAlerts([]));
        return () => {
            cancelled = true;
        };
    }, []);
    useEffect(() => {
        if (alerts === null || window.location.hash !== `#${TRIP_ALERTS_ANCHOR}`) return undefined;
        const timer = setTimeout(() => paperRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 700);
        return () => clearTimeout(timer);
    }, [alerts]);

    const add = async () => {
        try {
            setSaving(true);
            setError("");
            const { data } = await axiosInstance.post("/transporter/trips/alerts", { fromCity: from?.en || "", toCity: to?.en || "" });
            setAlerts((current) => [data.alert, ...(current || [])]);
            setFrom(null);
            setTo(null);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.trips.alertFailed", "Unable to save your alert."));
        } finally {
            setSaving(false);
        }
    };
    const toggle = async (alert, active) => {
        setAlerts((current) => current.map((item) => (item.id === alert.id ? { ...item, active } : item)));
        try {
            await axiosInstance.patch(`/transporter/trips/alerts/${alert.id}`, { active });
        } catch {
            setAlerts((current) => current.map((item) => (item.id === alert.id ? { ...item, active: !active } : item)));
        }
    };
    const remove = async (alert) => {
        try {
            await axiosInstance.delete(`/transporter/trips/alerts/${alert.id}`);
            setAlerts((current) => current.filter((item) => item.id !== alert.id));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.trips.alertFailed", "Unable to save your alert."));
        }
    };
    const picker = (value, onChange, label) => (
        <Autocomplete
            size="small"
            options={moroccanCities}
            value={value}
            onChange={(_, option) => onChange(option)}
            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
            isOptionEqualToValue={(option, other) => option.en === other.en}
            renderInput={(props) => <TextField {...props} label={label} />}
            sx={{ flex: 1, minWidth: 160 }}
        />
    );
    const any = t("transporterApp.trips.anyCity", "any city");

    return (
        <Paper ref={paperRef} id={TRIP_ALERTS_ANCHOR} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", scrollMarginTop: 96, ...sx }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                <SwapHorizRoundedIcon sx={{ color: "#CA8A04" }} />
                <Typography sx={{ fontWeight: 800 }}>{t("transporterApp.trips.alertsTitle", "Transporter: return trip alerts")}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                {t("transporterApp.trips.alertsHint", "Be told as soon as a truck or a van with free space goes on your route.")}
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mb: 2 }}>
                {picker(from, setFrom, t("transporterApp.trips.from", "From"))}
                {picker(to, setTo, t("transporterApp.trips.to", "To"))}
                <Button variant="contained" startIcon={<AddRoundedIcon />} disabled={saving || (!from && !to)} onClick={add} sx={{ flexShrink: 0 }}>
                    {t("transporterApp.trips.addAlert", "Add")}
                </Button>
            </Stack>
            {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>{error}</Alert>}
            <Stack spacing={1}>
                {(alerts || []).map((alert) => (
                    <Stack key={alert.id} direction="row" spacing={1} sx={{ alignItems: "center", p: 1, borderRadius: 2, bgcolor: alert.active ? "tint.FFFBEB" : "neutral.100" }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 700 }} noWrap>
                                {alert.fromCity ? cityName(alert.fromCity, lang) : any} → {alert.toCity ? cityName(alert.toCity, lang) : any}
                            </Typography>
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("transporterApp.trips.alertSent", "{{count}} trip(s) sent to you", { count: alert.sent || 0 })}</Typography>
                        </Box>
                        <Switch checked={alert.active} onChange={(event) => toggle(alert, event.target.checked)} inputProps={{ "aria-label": t("transporterApp.trips.alertOn", "Alert on") }} />
                        <Tooltip title={t("transporterApp.trips.deleteAlert", "Delete")}>
                            <IconButton onClick={() => remove(alert)}>
                                <DeleteOutlineRoundedIcon />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                ))}
                {alerts && !alerts.length && <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("transporterApp.trips.noAlerts", "No route alert yet.")}</Typography>}
            </Stack>
            <SettingHelp section="trips" items={["route"]} />
        </Paper>
    );
}
