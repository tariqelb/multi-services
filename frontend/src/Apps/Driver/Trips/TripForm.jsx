// src/Apps/Driver/Trips/TripForm.jsx
// /driver/trips/new and /driver/trips/:id/edit — a driver posts (or changes)
// a shared city to city trip: route, departure, places, price per person.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import EventSeatRoundedIcon from "@mui/icons-material/EventSeatRounded";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import { FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow } from "../../../Components/ui/FormKit";
import PinMap from "../Components/PinMap";
import { currentPosition, langOf } from "../driverFormat";

const localInput = (value) => {
    const date = new Date(value);
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function TripForm() {
    const { id } = useParams();
    const isEdit = Boolean(id);
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [form, setForm] = useState(() => ({ fromCity: "", toCity: "", departureAt: localInput(Date.now() + 24 * 3600000), places: 4, pricePerPerson: "", meetingPoint: "", meetingLocation: null, luggage: true, note: "" }));
    const [locating, setLocating] = useState(false);
    const [locked, setLocked] = useState(false); // passengers joined: cities and price stay
    const [needsProfile, setNeedsProfile] = useState(false);
    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        if (isEdit) {
            axiosInstance
                .get(`/driver/trips/${id}`)
                .then(({ data }) => {
                    if (cancelled) return;
                    const trip = data.trip;
                    setForm({ fromCity: trip.fromCity, toCity: trip.toCity, departureAt: localInput(trip.departureAt), places: trip.places, pricePerPerson: String(trip.pricePerPerson), meetingPoint: trip.meetingPoint, meetingLocation: trip.meetingLocation || null, luggage: trip.luggage, note: trip.note });
                    setLocked(trip.passengersCount > 0);
                })
                .catch(() => !cancelled && setMessage(t("driverApp.trips.notFound", "Trip not found.")))
                .finally(() => !cancelled && setLoading(false));
        } else {
            axiosInstance
                .get("/driver/me")
                .then(({ data }) => {
                    if (cancelled) return;
                    if (!data.profile) setNeedsProfile(true);
                    else setForm((current) => ({ ...current, fromCity: data.profile.baseCity, places: Math.min(4, data.profile.car.seats) }));
                })
                .catch(() => {});
        }
        return () => {
            cancelled = true;
        };
    }, [id, isEdit, t]);

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const body = { ...form, departureAt: new Date(form.departureAt).toISOString() };
            const { data } = isEdit ? await axiosInstance.put(`/driver/trips/${id}`, body) : await axiosInstance.post("/driver/trips", body);
            navigate(`/driver/trips/${data.trip.id}`, { replace: true });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("driverApp.trips.saveFailed", "Unable to save your trip."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <FormPage><Box sx={{ display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box></FormPage>;

    const cityPicker = (key, label) => (
        <Autocomplete
            options={moroccanCities}
            disabled={locked}
            value={moroccanCities.find((city) => city.en === form[key]) || null}
            onChange={(_, option) => set(key, option?.en || "")}
            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
            isOptionEqualToValue={(option, value) => option.en === value.en}
            renderInput={(props) => <TextField {...props} required label={label} error={Boolean(errors[key])} helperText={errors[key] || ""} />}
        />
    );

    return (
        <FormPage>
            <FormPageHeader
                icon={<AddRoadRoundedIcon />}
                badge={t("driverApp.trips.badge", "Shared trip")}
                title={isEdit ? t("driverApp.trips.editTitle", "Change my trip") : t("driverApp.trips.newTitle", "Post a shared trip")}
                subtitle={t("driverApp.trips.newSubtitle", "Going to another city? Post your trip with a price per person: travellers join until your taxi is full.")}
            />
            {needsProfile && (
                <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => navigate("/driver/publish")}>{t("driverApp.nav.publish", "Publish my driver profile")}</Button>}>
                    {t("driverApp.trips.needsProfile", "Publish your driver profile to post a trip.")}
                </Alert>
            )}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}
            {locked && <Alert severity="info" sx={{ mb: 2 }}>{t("driverApp.trips.lockedHint", "Passengers already joined: the route and the price cannot change. Passengers are told if you change the time.")}</Alert>}

            <FormSection icon={<RouteRoundedIcon />} title={t("driverApp.trips.route", "Route and departure")} number={1}>
                <FormGrid>
                    {cityPicker("fromCity", t("driverApp.trips.from", "From"))}
                    {cityPicker("toCity", t("driverApp.trips.to", "To"))}
                    <TextField
                        type="datetime-local"
                        required
                        label={t("driverApp.trips.departure", "Departure")}
                        value={form.departureAt}
                        onChange={(event) => set("departureAt", event.target.value)}
                        InputLabelProps={{ shrink: true }}
                        error={Boolean(errors.departureAt)}
                        helperText={errors.departureAt || ""}
                    />
                    <TextField
                        label={t("driverApp.trips.meetingPoint", "Meeting point")}
                        placeholder={t("driverApp.trips.meetingHint", "e.g. Grand taxi station, Inezgane")}
                        value={form.meetingPoint}
                        onChange={(event) => set("meetingPoint", event.target.value)}
                        inputProps={{ maxLength: 200 }}
                    />
                    <FullRow>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 1 }}>
                            <PlaceRoundedIcon sx={{ color: "#16A34A" }} />
                            <Typography sx={{ fontWeight: 700 }}>{t("driverApp.trips.meetingOnMap", "Meeting point on the map")}</Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<MyLocationRoundedIcon />}
                                disabled={locating}
                                onClick={async () => {
                                    setLocating(true);
                                    const point = await currentPosition();
                                    setLocating(false);
                                    if (point) set("meetingLocation", point);
                                }}
                            >
                                {locating ? t("driverApp.place.locating", "Locating...") : t("driverApp.place.myLocation", "My location")}
                            </Button>
                            {form.meetingLocation && <Chip size="small" color="success" variant="outlined" label={t("driverApp.place.pointSet", "Exact place set")} onDelete={() => set("meetingLocation", null)} />}
                        </Stack>
                        <PinMap value={form.meetingLocation} city={form.fromCity} color="#16A34A" label={t("driverApp.trips.meetingPoint", "Meeting point")} hint={t("driverApp.trips.tapMeeting", "Tap the map at the meeting point")} onChange={(point) => set("meetingLocation", point)} />
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {t("driverApp.trips.meetingMapHint", "Travellers see this place on a map. Tap the map or drag the pin.")}
                        </Typography>
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSection icon={<EventSeatRoundedIcon />} title={t("driverApp.trips.placesPrice", "Places and price")} number={2}>
                <FormGrid>
                    <TextField type="number" required label={t("driverApp.trips.places", "Places offered")} value={form.places} onChange={(event) => set("places", event.target.value)} inputProps={{ min: 1, max: 8 }} error={Boolean(errors.places)} helperText={errors.places || ""} />
                    <TextField type="number" required disabled={locked} label={t("driverApp.trips.price", "Price per person (MAD)")} value={form.pricePerPerson} onChange={(event) => set("pricePerPerson", event.target.value)} inputProps={{ min: 1 }} error={Boolean(errors.pricePerPerson)} helperText={errors.pricePerPerson || ""} />
                    <FormControlLabel control={<Switch checked={form.luggage} onChange={(event) => set("luggage", event.target.checked)} />} label={t("driverApp.trips.luggageOk", "Luggage accepted")} />
                    <FullRow>
                        <TextField fullWidth multiline minRows={2} label={t("driverApp.trips.note", "Note (optional)")} value={form.note} onChange={(event) => set("note", event.target.value)} inputProps={{ maxLength: 300 }} />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSubmitBar
                title={isEdit ? t("driverApp.form.saveTitle", "Save your changes") : t("driverApp.trips.publishTitle", "Publish your trip")}
                subtitle={t("driverApp.trips.publishHint", "Travellers who join appear on the trip page, with their phone.")}
                submitLabel={isEdit ? t("driverApp.form.save", "Save") : t("driverApp.form.publish", "Publish")}
                loadingLabel={t("driverApp.form.saving", "Saving...")}
                loading={saving}
                disabled={needsProfile}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("driverApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
