// src/Apps/Delivery/Components/DeliveryPricingSettings.jsx
// "Delivery: my prices" (Settings → My services). Shown on his public card
// ("From 15 MAD + 3 MAD/km"), and used for a suggested price on each request:
// start + road km × per km + the extras that apply (rounded to 5 MAD).
// hideWithoutProfile: nothing for a user who is not a delivery man.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, InputAdornment, Paper, Stack, TextField, Typography } from "@mui/material";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";

import axiosInstance from "../../../api/axiosInstance";
import SettingHelp from "../../../Components/Settings/SettingHelp";
import PricingGuide from "../../../Components/Settings/PricingGuide";
import { langOf, money, suggestDeliveryPrice, suggestionText } from "../courierFormat";

const DELIVERY_PRICING_ANCHOR = "delivery-pricing";
const KEYS = ["from", "perKm", "urgent", "night", "medium", "large", "buyForMe", "waitAndReturn"];
const EMPTY = Object.fromEntries(KEYS.map((key) => [key, ""]));
const toForm = (price) => Object.fromEntries(KEYS.map((key) => [key, price?.[key] != null ? String(price[key]) : ""]));

export default function DeliveryPricingSettings({ hideWithoutProfile = false, sx }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [hasProfile, setHasProfile] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [saved, setSaved] = useState(EMPTY);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/courier/me")
            .then(({ data }) => {
                if (cancelled) return;
                setHasProfile(Boolean(data.profile));
                if (data.profile) {
                    const values = toForm(data.profile.price);
                    setForm(values);
                    setSaved(values);
                    if (window.location.hash === `#${DELIVERY_PRICING_ANCHOR}`) setTimeout(() => document.getElementById(DELIVERY_PRICING_ANCHOR)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
                }
            })
            .catch(() => !cancelled && setHasProfile(false));
        return () => {
            cancelled = true;
        };
    }, []);

    if (!hasProfile && hideWithoutProfile) return null;

    const change = (key) => (event) => {
        setMessage(null);
        setForm((current) => ({ ...current, [key]: event.target.value }));
    };
    const dirty = JSON.stringify(form) !== JSON.stringify(saved);

    const save = async () => {
        try {
            setBusy(true);
            setMessage(null);
            const { data } = await axiosInstance.patch("/courier/me/pricing", form);
            const values = toForm(data.price);
            setForm(values);
            setSaved(values);
            setMessage({ severity: "success", text: t("deliveryApp.pricing.saved", "Saved. Your card shows your prices and each request comes with a suggested price.") });
        } catch (requestError) {
            const errors = requestError.response?.data?.errors;
            setMessage({ severity: "error", text: (errors && Object.values(errors)[0]) || requestError.response?.data?.message || t("deliveryApp.pricing.failed", "Unable to save your prices.") });
        } finally {
            setBusy(false);
        }
    };

    // Example: a 5 km urgent delivery of a large load, by day.
    const example = suggestDeliveryPrice({ ...form, night: "" }, { distanceKm: 5, urgent: true, loadSize: "large", when: "scheduled", scheduledAt: "2030-01-01T12:00:00Z" });
    const field = (key, label, hint, step = "1") => (
        <TextField
            key={key}
            type="number"
            label={label}
            value={form[key]}
            onChange={change(key)}
            helperText={hint}
            inputProps={{ min: 0, step }}
            InputProps={{ endAdornment: <InputAdornment position="end">{key === "perKm" ? t("deliveryApp.pricing.madPerKm", "MAD/km") : t("deliveryApp.currency", "MAD")}</InputAdornment> }}
        />
    );

    return (
        <Paper id={DELIVERY_PRICING_ANCHOR} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", scrollMarginTop: 90, ...sx }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 0.5 }}>
                <PaymentsRoundedIcon color="primary" />
                <Typography sx={{ fontWeight: 800 }}>{t("deliveryApp.pricing.title", "Delivery: my prices")}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                {t("deliveryApp.pricing.subtitle", "Clients see your starting price and price per km on your card. Each delivery request comes with a suggested price from these prices; you send it as it is or change it.")}
            </Typography>

            <PricingGuide kind="delivery" steps={["from", "perKm", "urgentNight", "load", "services"]} defaultOpen={!saved.from} />

            <Typography variant="overline" sx={{ color: "text.secondary", fontWeight: 800 }}>{t("deliveryApp.pricing.base", "Base price")}</Typography>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, mb: 2 }}>
                {field("from", t("deliveryApp.form.priceFrom", "Starting price"), t("deliveryApp.form.priceFromHint", "What a short delivery costs."))}
                {field("perKm", t("deliveryApp.form.perKm", "Per km"), t("deliveryApp.form.perKmHint", "Added for each km between the two places."), "0.5")}
            </Box>
            <Typography variant="overline" sx={{ color: "text.secondary", fontWeight: 800 }}>{t("deliveryApp.pricing.extras", "Extras (optional, empty = not added)")}</Typography>
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                {field("urgent", t("deliveryApp.form.urgent", "Extra when urgent"), "")}
                {field("night", t("deliveryApp.form.night", "Extra at night"), t("deliveryApp.form.nightHint", "Between 22:00 and 06:00."))}
                {field("medium", t("deliveryApp.form.medium", "Extra for a medium load"), "")}
                {field("large", t("deliveryApp.form.large", "Extra for a large load"), "")}
                {field("buyForMe", t("deliveryApp.form.buyForMeExtra", "Extra for “buy for me”"), "")}
                {field("waitAndReturn", t("deliveryApp.form.waitAndReturn", "Extra for “wait and return”"), "")}
            </Box>

            <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                <Typography variant="body2">
                    {example
                        ? t("deliveryApp.pricing.example", "Example: an urgent delivery of a large load, 5 km away, by day: {{price}}", { price: money(t, example.amount, lang) })
                        : t("deliveryApp.pricing.noFrom", "Enter a starting price to get suggested prices.")}
                </Typography>
                {example && <Typography variant="caption" sx={{ color: "text.secondary" }}>{suggestionText(t, example, lang)}</Typography>}
            </Box>

            {message && <Alert severity={message.severity} sx={{ mt: 2 }}>{message.text}</Alert>}
            <Stack direction="row" sx={{ justifyContent: "flex-end", mt: 2 }}>
                <Button variant="contained" onClick={save} disabled={busy || !dirty}>
                    {t("deliveryApp.pricing.save", "Save my prices")}
                </Button>
            </Stack>
            <SettingHelp section="deliveryPricing" items={["from", "perKm", "extras"]} />
        </Paper>
    );
}
