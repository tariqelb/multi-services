// src/Apps/Driver/Rides/RequestRidePage.jsx
//
// /driver/request — ask for a taxi: pickup, destination, now or later,
// passengers. No price: taxi drivers answer with theirs.
// ?driver=<profile id>: the request goes to that driver only.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Chip, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import SwapVertRoundedIcon from "@mui/icons-material/SwapVertRounded";
import IconButton from "@mui/material/IconButton";

import axiosInstance from "../../../api/axiosInstance";
import { ChoiceChips, FormPage, FormPageHeader, FormSection, FormSubmitBar } from "../../../Components/ui/FormKit";
import PlaceField from "../Components/PlaceField";
import { fullName } from "../driverFormat";

const emptyPlace = () => ({ city: "", address: "", lat: null, lng: null });
const localInput = (date) => {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function RequestRidePage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const driverId = params.get("driver") || "";

    const [pickup, setPickup] = useState(emptyPlace);
    const [destination, setDestination] = useState(emptyPlace);
    const [when, setWhen] = useState("now");
    const [scheduledAt, setScheduledAt] = useState(() => localInput(new Date(Date.now() + 2 * 3600000)));
    const [passengers, setPassengers] = useState(1);
    const [luggage, setLuggage] = useState(false);
    const [note, setNote] = useState("");
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [sending, setSending] = useState(false);
    const [direct, setDirect] = useState(null);

    // Asking one driver: his name, and his city as the default pickup city.
    useEffect(() => {
        if (!driverId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/driver/drivers/${driverId}`)
            .then(({ data }) => {
                if (cancelled) return;
                setDirect(data.driver);
                setPickup((current) => (current.city ? current : { ...current, city: data.driver.baseCity }));
            })
            .catch(() => !cancelled && setDirect(null));
        return () => {
            cancelled = true;
        };
    }, [driverId]);

    const swap = () => {
        setPickup(destination);
        setDestination(pickup);
    };

    const submit = async () => {
        try {
            setSending(true);
            setErrors({});
            setMessage("");
            const { data } = await axiosInstance.post("/driver/requests", {
                pickup,
                destination,
                when,
                scheduledAt: when === "scheduled" ? new Date(scheduledAt).toISOString() : null,
                passengers,
                luggage,
                note,
                ...(driverId ? { driverId } : {}),
            });
            navigate(`/driver/rides/${data.request.id}`, { replace: true });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            if (body.code === "ALREADY_WAITING" && body.requestId) {
                navigate(`/driver/rides/${body.requestId}`);
                return;
            }
            setErrors(body.errors || {});
            setMessage(body.message || t("driverApp.request.failed", "Unable to send your request."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSending(false);
        }
    };

    const intercity = pickup.city && destination.city && pickup.city !== destination.city;

    return (
        <FormPage>
            <FormPageHeader
                icon={<NearMeRoundedIcon />}
                badge={t("driverApp.request.badge", "Taxi")}
                title={direct ? t("driverApp.request.titleDirect", "Ask {{name}} for a ride", { name: fullName(direct) }) : t("driverApp.request.title", "Ask for a taxi")}
                subtitle={t("driverApp.request.subtitle", "Say where you are and where you go. Taxi drivers answer with their price; you accept the one you want, or none.")}
                showRequiredNote={false}
            />
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<RouteRoundedIcon />} title={t("driverApp.request.route", "Your ride")} number={1}>
                <Stack spacing={2.5}>
                    <PlaceField name="pickup" label={t("driverApp.ride.from", "Pickup")} value={pickup} onChange={setPickup} errors={errors} color="#16A34A" />
                    <Box sx={{ display: "flex", justifyContent: "center" }}>
                        <IconButton onClick={swap} aria-label={t("driverApp.request.swap", "Swap pickup and destination")} sx={{ border: "1px solid", borderColor: "divider" }}>
                            <SwapVertRoundedIcon />
                        </IconButton>
                    </Box>
                    <PlaceField name="destination" label={t("driverApp.ride.to", "Destination")} value={destination} onChange={setDestination} errors={errors} color="#DC2626" allowMyLocation={false} />
                    {intercity && (
                        <Alert severity="info" icon={<RouteRoundedIcon />}>
                            {t("driverApp.request.intercityNote", "City to city: drivers of {{city}} who drive to other cities receive your request. Going with other people? See the shared trips.", { city: pickup.city })}
                        </Alert>
                    )}
                </Stack>
            </FormSection>

            <FormSection icon={<ScheduleRoundedIcon />} title={t("driverApp.request.when", "When?")} number={2}>
                <Stack spacing={2}>
                    <ChoiceChips
                        options={[
                            { value: "now", label: t("driverApp.request.now", "Now") },
                            { value: "scheduled", label: t("driverApp.request.later", "Later (book)") },
                        ]}
                        value={when}
                        onChange={setWhen}
                    />
                    {when === "scheduled" && (
                        <TextField
                            type="datetime-local"
                            label={t("driverApp.request.dateTime", "Date and time")}
                            value={scheduledAt}
                            onChange={(event) => setScheduledAt(event.target.value)}
                            error={Boolean(errors.scheduledAt)}
                            helperText={errors.scheduledAt || t("driverApp.request.laterHint", "Drivers can answer until 15 minutes before.")}
                            InputLabelProps={{ shrink: true }}
                            sx={{ maxWidth: 320 }}
                        />
                    )}
                    {when === "now" && (
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("driverApp.request.nowHint", "Online drivers near you receive it at once. It waits 10 minutes for prices.")}
                        </Typography>
                    )}
                </Stack>
            </FormSection>

            <FormSection icon={<TuneRoundedIcon />} title={t("driverApp.request.details", "Details")} number={3}>
                <Stack spacing={2}>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("driverApp.request.passengers", "Passengers")}</Typography>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {[1, 2, 3, 4, 5, 6].map((count) => (
                                <Chip key={count} label={count} clickable color={passengers === count ? "primary" : "default"} variant={passengers === count ? "filled" : "outlined"} onClick={() => setPassengers(count)} sx={{ minWidth: 44, fontWeight: 700 }} />
                            ))}
                        </Stack>
                        {errors.passengers && <Typography variant="caption" color="error">{errors.passengers}</Typography>}
                    </Box>
                    <FormControlLabel control={<Switch checked={luggage} onChange={(event) => setLuggage(event.target.checked)} />} label={t("driverApp.request.luggage", "I have luggage")} />
                    <TextField
                        multiline
                        minRows={2}
                        label={t("driverApp.request.note", "Note for the driver (optional)")}
                        placeholder={t("driverApp.request.notePlaceholder", "e.g. I am in front of the pharmacy, with a child seat")}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        inputProps={{ maxLength: 300 }}
                    />
                </Stack>
            </FormSection>

            <FormSubmitBar
                title={t("driverApp.request.submitTitle", "No price to set")}
                subtitle={t("driverApp.request.submitHint", "Drivers send you their price. Their phone appears only after you accept one.")}
                submitLabel={t("driverApp.request.submit", "Find a taxi")}
                loadingLabel={t("driverApp.request.sending", "Sending...")}
                loading={sending}
                onSubmit={submit}
                submitIcon={<NearMeRoundedIcon />}
            />
        </FormPage>
    );
}
