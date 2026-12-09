// src/Apps/Transporter/Trips/TripForm.jsx
//
// /transporter/trips/new and /transporter/trips/:id/edit — a transporter
// posts a return trip: route (with the cities on the way), date (± days,
// every week), free space, what he takes, price (and a "last call" price
// close to the date), at his place or door to door.
// /transporter/trips/new?from=:id copies an old trip (new date).
// API: GET /api/transporter/me, POST /api/transporter/trips, PUT /api/transporter/trips/:id

import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";
import PaidRoundedIcon from "@mui/icons-material/PaidRounded";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import { ChoiceChips, FieldGroupTitle, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow } from "../../../Components/ui/FormKit";
import { SERVICES, TRIP_PICKUP, TRIP_PRICE_MODES, TRIP_SPACE, kg, langOf, localInput, pickupLabel, serviceLabel, spaceLabel, tripPriceModeLabel } from "../transporterFormat";

const tomorrowMorning = () => {
    const date = new Date(Date.now() + 86400000);
    date.setHours(8, 0, 0, 0);
    return localInput(date);
};
const EMPTY = { fromCity: "", toCity: "", stops: [], departureAt: "", flexibleDays: 0, repeatWeekly: false, capacityKg: "", volumeM3: "", space: "half", goods: [], refused: "", price: { mode: "kg", amount: "", lastCall: "" }, pickup: "depot", doorFee: "", note: "" };
const fromTrip = (trip, { keepDate = true } = {}) => ({
    fromCity: trip.fromCity,
    toCity: trip.toCity,
    stops: trip.stops || [],
    departureAt: keepDate ? localInput(trip.departureAt) : tomorrowMorning(),
    flexibleDays: trip.flexibleDays || 0,
    repeatWeekly: Boolean(trip.repeatWeekly),
    capacityKg: trip.capacityKg ? String(trip.capacityKg) : "",
    volumeM3: trip.volumeM3 ? String(trip.volumeM3) : "",
    space: trip.space || "half",
    goods: trip.goods || [],
    refused: trip.refused || "",
    price: { mode: trip.price?.mode || "agree", amount: trip.price?.amount ? String(trip.price.amount) : "", lastCall: trip.price?.lastCall ? String(trip.price.lastCall) : "" },
    pickup: trip.pickup || "depot",
    doorFee: trip.doorFee ? String(trip.doorFee) : "",
    note: trip.note || "",
});

export default function TripForm() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const [search] = useSearchParams();
    const copyOf = search.get("from");
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [form, setForm] = useState(() => ({ ...EMPTY, departureAt: tomorrowMorning() }));
    const [profile, setProfile] = useState(null);
    const [locked, setLocked] = useState(false); // clients booked: the cities stay
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const { data } = await axiosInstance.get("/transporter/me");
                if (cancelled) return;
                setProfile(data.profile || false);
                const source = id || copyOf;
                if (source) {
                    const { data: body } = await axiosInstance.get(`/transporter/trips/${source}`);
                    if (cancelled) return;
                    setForm(fromTrip(body.trip, { keepDate: isEdit }));
                    if (isEdit) setLocked((body.trip.bookings || []).some((booking) => ["pending", "accepted"].includes(booking.status)));
                } else if (data.profile) {
                    // Usually the way back home: to his city, from a city he goes to.
                    const away = (data.profile.intercityCities || [])[0] || "";
                    setForm((current) => ({ ...current, toCity: data.profile.baseCity || "", fromCity: away, capacityKg: data.profile.vehicle?.capacityKg ? String(data.profile.vehicle.capacityKg) : "" }));
                }
            } catch (requestError) {
                if (!cancelled) setMessage(requestError.response?.data?.message || t("transporterApp.trips.notFound", "Trip not found."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [id, copyOf, isEdit, t]);

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const setPrice = (key, value) => setForm((current) => ({ ...current, price: { ...current.price, [key]: value } }));
    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const body = { ...form, departureAt: form.departureAt ? new Date(form.departureAt).toISOString() : "" };
            const { data } = isEdit ? await axiosInstance.put(`/transporter/trips/${id}`, body) : await axiosInstance.post("/transporter/trips", body);
            const reached = data.reached ? (data.reached.requests || 0) + (data.reached.alerts || 0) : 0;
            navigate(`/transporter/trips/${data.trip.id}`, { replace: true, state: isEdit ? null : { posted: true, reached } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("transporterApp.trips.saveFailed", "Unable to save your trip."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <FormPage><Box sx={{ display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box></FormPage>;

    const cityLabel = (option) => (lang === "ar" ? option.ar || option.en : option.en);
    const cityPicker = (key, label) => (
        <Autocomplete
            options={moroccanCities}
            disabled={locked}
            value={moroccanCities.find((city) => city.en === form[key]) || null}
            onChange={(_, option) => set(key, option?.en || "")}
            getOptionLabel={cityLabel}
            isOptionEqualToValue={(option, value) => option.en === value.en}
            renderInput={(props) => <TextField {...props} required label={label} error={Boolean(errors[key])} helperText={errors[key] || ""} />}
        />
    );
    const vehicleKg = profile?.vehicle?.capacityKg || 0;
    const paid = form.price.mode !== "agree";
    const amountLabel = { kg: t("transporterApp.trips.amountKg", "Price per kg (MAD)"), item: t("transporterApp.trips.amountItem", "Price per item (MAD)"), trip: t("transporterApp.trips.amountTrip", "Price for the free space (MAD)") }[form.price.mode];

    return (
        <FormPage>
            <FormPageHeader
                icon={<AddRoadRoundedIcon />}
                badge={t("transporterApp.trips.badge", "Return trips")}
                title={isEdit ? t("transporterApp.trips.editTitle", "Change my trip") : t("transporterApp.trips.newTitle", "Post a return trip")}
                subtitle={t("transporterApp.trips.newSubtitle", "Coming back empty, or with free space? Say when and how much: clients going that way book a part of it or call you.")}
            />
            {profile === false && (
                <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => navigate("/transporter/publish")}>{t("transporterApp.banner.publish", "I have a vehicle: publish my profile")}</Button>}>
                    {t("transporterApp.trips.needsProfile", "Publish your transporter profile to post a trip.")}
                </Alert>
            )}
            {profile && profile.serviceArea === "city" && <Alert severity="info" sx={{ mb: 2 }}>{t("transporterApp.trips.cityOnlyHint", "Your profile says you work inside your city: clients will still see this trip. Add “City to city” to your profile to receive the requests between cities too.")}</Alert>}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}
            {locked && <Alert severity="info" sx={{ mb: 2 }}>{t("transporterApp.trips.lockedHint", "Clients booked this trip: the cities cannot change. They are told if you change the date.")}</Alert>}

            <FormSection icon={<RouteRoundedIcon />} title={t("transporterApp.trips.routeSection", "Route and date")} number={1}>
                <FormGrid>
                    {cityPicker("fromCity", t("transporterApp.trips.from", "From"))}
                    {cityPicker("toCity", t("transporterApp.trips.to", "To"))}
                    <FullRow>
                        <Autocomplete
                            multiple
                            disabled={locked}
                            options={moroccanCities.filter((city) => city.en !== form.fromCity && city.en !== form.toCity)}
                            value={form.stops.map((stop) => moroccanCities.find((city) => city.en === stop) || { en: stop })}
                            onChange={(_, options) => set("stops", options.map((option) => option.en).slice(0, 5))}
                            getOptionLabel={cityLabel}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} label={t("transporterApp.trips.stops", "Cities on the way (optional)")} helperText={t("transporterApp.trips.stopsHint", "In order. Clients of these cities can book too (up to 5).")} />}
                        />
                    </FullRow>
                    <TextField
                        type="datetime-local"
                        required
                        label={t("transporterApp.trips.departure", "I leave on")}
                        value={form.departureAt}
                        onChange={(event) => set("departureAt", event.target.value)}
                        slotProps={{ inputLabel: { shrink: true } }}
                        error={Boolean(errors.departureAt)}
                        helperText={errors.departureAt || ""}
                    />
                    <TextField select label={t("transporterApp.trips.flexible", "Flexible date")} value={form.flexibleDays} onChange={(event) => set("flexibleDays", Number(event.target.value))} error={Boolean(errors.flexibleDays)} helperText={errors.flexibleDays || ""}>
                        {[0, 1, 2, 3].map((value) => (
                            <MenuItem key={value} value={value}>{value ? t("transporterApp.trips.around", "± {{count}} day(s)", { count: value }) : t("transporterApp.trips.exactDate", "Exact date")}</MenuItem>
                        ))}
                    </TextField>
                    <FullRow>
                        <FormControlLabel
                            control={<Switch checked={form.repeatWeekly} onChange={(event) => set("repeatWeekly", event.target.checked)} />}
                            label={
                                <Box>
                                    <Typography sx={{ fontWeight: 600 }}>{t("transporterApp.trips.repeat", "I do this trip every week")}</Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("transporterApp.trips.repeatHint", "When the date passes, the same trip is posted again for the next week.")}</Typography>
                                </Box>
                            }
                            sx={{ alignItems: "flex-start", "& .MuiSwitch-root": { mt: -0.5 } }}
                        />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSection icon={<Inventory2RoundedIcon />} title={t("transporterApp.trips.spaceSection", "Free space and what you take")} number={2}>
                <FormGrid>
                    <TextField
                        type="number"
                        label={t("transporterApp.trips.capacityKg", "Free space (kg)")}
                        value={form.capacityKg}
                        onChange={(event) => set("capacityKg", event.target.value)}
                        inputProps={{ min: 1, max: vehicleKg || undefined }}
                        error={Boolean(errors.capacityKg)}
                        helperText={errors.capacityKg || (vehicleKg ? t("transporterApp.trips.vehicleKg", "Your vehicle carries {{value}}. Leave empty if you do not know.", { value: kg(t, vehicleKg, lang) }) : "")}
                    />
                    <TextField type="number" label={t("transporterApp.trips.volume", "Volume (m³, optional)")} value={form.volumeM3} onChange={(event) => set("volumeM3", event.target.value)} inputProps={{ min: 0.1, step: 0.5 }} error={Boolean(errors.volumeM3)} helperText={errors.volumeM3 || ""} />
                    <FullRow>
                        <FieldGroupTitle>{t("transporterApp.trips.spaceQuestion", "How much of the vehicle is free?")}</FieldGroupTitle>
                        <ChoiceChips options={TRIP_SPACE.map((item) => ({ value: item.value, label: spaceLabel(t, item.value) }))} value={form.space} onChange={(value) => set("space", value)} />
                    </FullRow>
                    <FullRow>
                        <FieldGroupTitle>{t("transporterApp.trips.goods", "What you take (none chosen: anything)")}</FieldGroupTitle>
                        <ChoiceChips multiple size="small" options={SERVICES.map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))} value={form.goods} onChange={(value) => set("goods", value)} />
                    </FullRow>
                    <FullRow>
                        <TextField fullWidth label={t("transporterApp.trips.refused", "What you do not take (optional)")} placeholder={t("transporterApp.trips.refusedHint", "e.g. no gas bottles, no animals, nothing fragile")} value={form.refused} onChange={(event) => set("refused", event.target.value)} inputProps={{ maxLength: 200 }} />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSection icon={<PaidRoundedIcon />} title={t("transporterApp.trips.priceSection", "Price and handover")} number={3}>
                <FormGrid>
                    <FullRow>
                        <ChoiceChips options={TRIP_PRICE_MODES.map((item) => ({ value: item.value, label: tripPriceModeLabel(t, item.value) }))} value={form.price.mode} onChange={(value) => setPrice("mode", value)} />
                    </FullRow>
                    {paid && (
                        <>
                            <TextField type="number" required label={amountLabel} value={form.price.amount} onChange={(event) => setPrice("amount", event.target.value)} inputProps={{ min: 1 }} error={Boolean(errors["price.amount"])} helperText={errors["price.amount"] || ""} />
                            <TextField
                                type="number"
                                label={t("transporterApp.trips.lastCallPrice", "“Last call” price (optional)")}
                                value={form.price.lastCall}
                                onChange={(event) => setPrice("lastCall", event.target.value)}
                                inputProps={{ min: 1 }}
                                error={Boolean(errors["price.lastCall"])}
                                helperText={errors["price.lastCall"] || t("transporterApp.trips.lastCallHint", "Lower price shown in the last 2 days, to fill the space.")}
                            />
                        </>
                    )}
                    <TextField select label={t("transporterApp.trips.pickup", "Handover")} value={form.pickup} onChange={(event) => set("pickup", event.target.value)}>
                        {TRIP_PICKUP.map((item) => (
                            <MenuItem key={item.value} value={item.value}>{pickupLabel(t, item.value)}</MenuItem>
                        ))}
                    </TextField>
                    {form.pickup !== "depot" && (
                        <TextField type="number" label={t("transporterApp.trips.doorFee", "Extra for door to door (MAD)")} value={form.doorFee} onChange={(event) => set("doorFee", event.target.value)} inputProps={{ min: 0 }} error={Boolean(errors.doorFee)} helperText={errors.doorFee || ""} />
                    )}
                    <FullRow>
                        <TextField fullWidth multiline minRows={2} label={t("transporterApp.trips.note", "Note for clients (optional)")} placeholder={t("transporterApp.trips.noteHint", "e.g. Loading at Derb Omar from 6 am, call me the day before.")} value={form.note} onChange={(event) => set("note", event.target.value)} inputProps={{ maxLength: 400 }} />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <Stack sx={{ mb: 1 }}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("transporterApp.trips.publishInfo", "Clients with a request on this way and those with an alert on this route are told at once.")}
                </Typography>
            </Stack>
            <FormSubmitBar
                title={isEdit ? t("transporterApp.trips.saveTitle", "Save your changes") : t("transporterApp.trips.publishTitle", "Publish your trip")}
                subtitle={t("transporterApp.trips.publishHint", "You accept or refuse each booking. An accepted booking becomes a job you follow like the others.")}
                submitLabel={isEdit ? t("transporterApp.form.save", "Save") : t("transporterApp.form.publish", "Publish")}
                loadingLabel={t("transporterApp.form.saving", "Saving...")}
                loading={saving}
                disabled={!profile}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("transporterApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
