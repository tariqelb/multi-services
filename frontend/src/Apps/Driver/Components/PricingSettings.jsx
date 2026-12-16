// src/Apps/Driver/Components/PricingSettings.jsx
// "My prices" of a taxi driver (private, never shown to clients).
// With a price per km, every ride request comes with a suggested price that
// pre-fills the driver's price: he sends it as it is or changes it.
// hideWithoutProfile: nothing shown for a user who is not a taxi driver (Settings page).

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, InputAdornment, Paper, Stack, TextField, Typography } from "@mui/material";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";

import axiosInstance from "../../../api/axiosInstance";
import SettingHelp from "../../../Components/Settings/SettingHelp";
import PricingGuide from "../../../Components/Settings/PricingGuide";
import { examplePrice } from "../ridePricing";
import { langOf, money } from "../driverFormat";

const EMPTY = { perKm: "", pickupFee: "", minimum: "", nightPercent: "" };
const toForm = (pricing) => ({
    perKm: pricing?.perKm != null ? String(pricing.perKm) : "",
    pickupFee: pricing?.pickupFee ? String(pricing.pickupFee) : "",
    minimum: pricing?.minimum ? String(pricing.minimum) : "",
    nightPercent: pricing?.nightPercent ? String(pricing.nightPercent) : "",
});

export default function PricingSettings({ hideWithoutProfile = false, sx }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [hasProfile, setHasProfile] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [saved, setSaved] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null); // { severity, text }

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/driver/me")
            .then(({ data }) => {
                if (cancelled) return;
                setHasProfile(Boolean(data.profile));
                if (data.profile) {
                    const values = toForm(data.profile.pricing);
                    setForm(values);
                    setSaved(values);
                    // Opened from "Set my prices" (Ride requests): show this card.
                    if (window.location.hash === "#taxi-pricing") setTimeout(() => document.getElementById("taxi-pricing")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
                }
            })
            .catch(() => !cancelled && setHasProfile(false));
        return () => {
            cancelled = true;
        };
    }, []);

    if (hasProfile === false && hideWithoutProfile) return null;
    if (hasProfile === null && hideWithoutProfile) return null;

    const change = (key) => (event) => {
        setMessage(null);
        setForm((current) => ({ ...current, [key]: event.target.value }));
    };
    const dirty = JSON.stringify(form) !== JSON.stringify(saved);

    const save = async () => {
        try {
            setBusy(true);
            setMessage(null);
            const { data } = await axiosInstance.patch("/driver/me/pricing", form);
            const values = toForm(data.pricing);
            setForm(values);
            setSaved(values);
            setMessage({ severity: "success", text: t("driverApp.pricing.saved", "Saved. Your next ride requests come with a suggested price.") });
        } catch (requestError) {
            setMessage({ severity: "error", text: requestError.response?.data?.message || t("driverApp.pricing.failed", "Unable to save your prices.") });
        } finally {
            setBusy(false);
        }
    };

    const day = examplePrice(form, 10);
    const night = examplePrice(form, 10, true);
    const field = (key, label, unit, max, step = "1") => (
        <TextField
            type="number"
            label={label}
            value={form[key]}
            onChange={change(key)}
            inputProps={{ min: 0, max, step }}
            InputProps={{ endAdornment: <InputAdornment position="end">{unit}</InputAdornment> }}
            sx={{ flex: 1, minWidth: 150 }}
        />
    );

    return (
        <Paper id="taxi-pricing" variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", scrollMarginTop: 90, ...sx }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 0.5 }}>
                <PaymentsRoundedIcon color="primary" />
                <Typography sx={{ fontWeight: 800 }}>{t("driverApp.pricing.title", "Taxi: my prices")}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                {t("driverApp.pricing.subtitle", "With your price per km, each ride request comes with a suggested price. You send it as it is or change it. Clients never see these settings.")}
            </Typography>

            <PricingGuide kind="taxi" steps={["perKm", "pickupFee", "minimum", "night"]} defaultOpen={!saved.perKm} />

            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
                {field("perKm", t("driverApp.pricing.perKm", "Price per km"), t("driverApp.pricing.madPerKm", "MAD/km"), 100, "0.5")}
                {field("pickupFee", t("driverApp.pricing.pickupFee", "Pickup fee"), t("driverApp.currency", "MAD"), 500)}
                {field("minimum", t("driverApp.pricing.minimum", "Minimum price"), t("driverApp.currency", "MAD"), 2000)}
                {field("nightPercent", t("driverApp.pricing.night", "Night rate (22:00–06:00)"), "%", 200, "5")}
            </Stack>

            <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                <Typography variant="body2">
                    {day == null
                        ? t("driverApp.pricing.noPerKm", "Enter a price per km to get suggested prices.")
                        : t("driverApp.pricing.example", "Example: a 10 km ride costs {{day}} by day and {{night}} at night.", { day: money(t, day, lang), night: money(t, night, lang) })}
                </Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    {t("driverApp.pricing.roadNote", "Requests give the straight-line distance: the suggestion adds about 30% for the real roads, then rounds to 5 MAD.")}
                </Typography>
            </Box>

            {message && <Alert severity={message.severity} sx={{ mt: 2 }}>{message.text}</Alert>}
            <Stack direction="row" sx={{ justifyContent: "flex-end", mt: 2 }}>
                <Button variant="contained" onClick={save} disabled={busy || !dirty}>
                    {t("driverApp.pricing.save", "Save my prices")}
                </Button>
            </Stack>
            <SettingHelp section="taxiPricing" items={["perKm", "pickupFee", "minimum", "night"]} />
        </Paper>
    );
}
