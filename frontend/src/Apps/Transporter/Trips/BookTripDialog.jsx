// src/Apps/Transporter/Trips/BookTripDialog.jsx
// A client asks for a place on a return trip: from / to (cities of the trip),
// what (category, description, weight, items), door to door, a message, and
// confirms what he sends is legal. The estimated price follows the trip price.
// API: POST /api/transporter/trips/:id/book

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";

import axiosInstance from "../../../api/axiosInstance";
import { SERVICES, cityName, estimateTripPrice as estimate, langOf, money, routeCities, serviceLabel } from "../transporterFormat";

export default function BookTripDialog({ trip, open, onClose, onBooked }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const cities = routeCities(trip);
    const categories = trip.goods?.length && !trip.goods.includes("other") ? SERVICES.filter((item) => trip.goods.includes(item.value)) : SERVICES;
    const [form, setForm] = useState({ fromCity: cities[0], toCity: cities[cities.length - 1], category: categories[0]?.value || "parcels", description: "", weightKg: "", items: "", door: false, pickupAddress: "", destinationAddress: "", message: "", legalConfirmed: false });
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);
    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const fromIndex = cities.indexOf(form.fromCity);
    const price = estimate(trip, form);

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            await axiosInstance.post(`/transporter/trips/${trip.id}/book`, form);
            onBooked?.();
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("transporterApp.trips.bookFailed", "Unable to book this trip."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
            <DialogTitle sx={{ fontWeight: 800 }}>{t("transporterApp.trips.bookTitle", "Book a place on this trip")}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 1 }}>
                    {message && <Alert severity="error">{message}</Alert>}
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                        <TextField select fullWidth label={t("transporterApp.trips.from", "From")} value={form.fromCity} onChange={(event) => setForm((current) => ({ ...current, fromCity: event.target.value, toCity: cities.indexOf(current.toCity) > cities.indexOf(event.target.value) ? current.toCity : cities[cities.length - 1] }))}>
                            {cities.slice(0, -1).map((city) => (
                                <MenuItem key={city} value={city}>{cityName(city, lang)}</MenuItem>
                            ))}
                        </TextField>
                        <TextField select fullWidth label={t("transporterApp.trips.to", "To")} value={form.toCity} onChange={(event) => set("toCity", event.target.value)} error={Boolean(errors.toCity)} helperText={errors.toCity || ""}>
                            {cities.slice(Math.max(1, fromIndex + 1)).map((city) => (
                                <MenuItem key={city} value={city}>{cityName(city, lang)}</MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                    <TextField select label={t("transporterApp.trips.whatSend", "What you send")} value={form.category} onChange={(event) => set("category", event.target.value)} error={Boolean(errors.category)} helperText={errors.category || ""}>
                        {categories.map((item) => (
                            <MenuItem key={item.value} value={item.value}>{serviceLabel(t, item.value)}</MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        multiline
                        minRows={2}
                        required
                        label={t("transporterApp.trips.description", "Describe it")}
                        placeholder={t("transporterApp.trips.descriptionHint", "e.g. 4 boxes of clothes and a small fridge")}
                        value={form.description}
                        onChange={(event) => set("description", event.target.value)}
                        inputProps={{ maxLength: 400 }}
                        error={Boolean(errors.description)}
                        helperText={errors.description || ""}
                    />
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                        <TextField fullWidth type="number" required={trip.price?.mode === "kg"} label={t("transporterApp.trips.weight", "Weight (kg, about)")} value={form.weightKg} onChange={(event) => set("weightKg", event.target.value)} inputProps={{ min: 1 }} error={Boolean(errors.weightKg)} helperText={errors.weightKg || ""} />
                        <TextField fullWidth type="number" required={trip.price?.mode === "item"} label={t("transporterApp.trips.items", "Number of items")} value={form.items} onChange={(event) => set("items", event.target.value)} inputProps={{ min: 1 }} error={Boolean(errors.items)} helperText={errors.items || ""} />
                    </Stack>
                    {trip.pickup !== "depot" && (
                        <Box>
                            <FormControlLabel control={<Switch checked={form.door} onChange={(event) => set("door", event.target.checked)} />} label={trip.doorFee ? t("transporterApp.trips.doorAsk", "Door to door (+{{value}})", { value: money(t, trip.doorFee, lang) }) : t("transporterApp.trips.doorAskFree", "Door to door")} />
                            {form.door && (
                                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 1 }}>
                                    <TextField fullWidth label={t("transporterApp.trips.pickupAddress", "Pickup address")} value={form.pickupAddress} onChange={(event) => set("pickupAddress", event.target.value)} inputProps={{ maxLength: 160 }} />
                                    <TextField fullWidth label={t("transporterApp.trips.destinationAddress", "Delivery address")} value={form.destinationAddress} onChange={(event) => set("destinationAddress", event.target.value)} inputProps={{ maxLength: 160 }} />
                                </Stack>
                            )}
                        </Box>
                    )}
                    <TextField multiline minRows={2} label={t("transporterApp.trips.message", "Message to the transporter (optional)")} value={form.message} onChange={(event) => set("message", event.target.value)} inputProps={{ maxLength: 400 }} />
                    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: "tint.F0FDF4", border: "1px solid var(--ms-BBF7D0)" }}>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("transporterApp.trips.estimate", "Estimated price")}</Typography>
                        <Typography sx={{ fontWeight: 900, fontSize: "1.25rem" }}>{price === null ? t("transporterApp.trips.priceAgree", "Price to agree") : money(t, price, lang)}</Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("transporterApp.trips.estimateHint", "The transporter confirms the final price when he accepts.")}</Typography>
                    </Box>
                    <FormControlLabel
                        control={<Checkbox checked={form.legalConfirmed} onChange={(event) => set("legalConfirmed", event.target.checked)} />}
                        label={<Typography variant="body2">{t("transporterApp.trips.legal", "I confirm that what I send is legal and that the transporter may check it.")}</Typography>}
                    />
                    {errors.legalConfirmed && <Typography variant="caption" color="error">{errors.legalConfirmed}</Typography>}
                </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={onClose} disabled={saving}>{t("transporterApp.actions.cancel", "Cancel")}</Button>
                <Button variant="contained" onClick={submit} disabled={saving || !form.legalConfirmed}>
                    {saving ? t("transporterApp.form.saving", "Saving...") : t("transporterApp.trips.sendBooking", "Send my booking")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
