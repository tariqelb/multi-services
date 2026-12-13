// src/Apps/Driver/Trips/TripDetailsPage.jsx
//
// /driver/trips/:id — one shared trip.
//   traveller   join (places), leave, driver's phone once joined, rate after
//   driver      passengers with their phones, remove one, change, departed,
//               finished, cancel, rate passengers after

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import EastRoundedIcon from "@mui/icons-material/EastRounded";
import EventSeatRoundedIcon from "@mui/icons-material/EventSeatRounded";
import PersonRemoveRoundedIcon from "@mui/icons-material/PersonRemoveRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import ContactButtons from "../Components/ContactButtons";
import DriverAvatar from "../Components/DriverAvatar";
import RateDialog from "../Components/RateDialog";
import RatingLine from "../Components/RatingLine";
import PlacesMap from "../Components/PlacesMap";
import ReportButton from "../Components/ReportButton";
import useDriverLive from "../useDriverLive";
import { carText, cityName, formatDateTime, fullName, langOf, money } from "../driverFormat";

export default function TripDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [trip, setTrip] = useState(null);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [busy, setBusy] = useState(false);
    const [places, setPlaces] = useState(1);
    const [note, setNote] = useState("");
    const [confirm, setConfirm] = useState(null); // { title, text, run }
    const [rate, setRate] = useState(null); // { userId?, name }

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/driver/trips/${id}`);
            setTrip(data.trip);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.trips.notFound", "Trip not found."));
        }
    }, [id, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useDriverLive(load, { match: (payload) => payload.tripId === id });

    const act = async (fn) => {
        try {
            setBusy(true);
            setActionError("");
            await fn();
            await load();
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || t("driverApp.actions.failed", "Something went wrong. Please try again."));
            await load();
        } finally {
            setBusy(false);
        }
    };
    const ask = (title, text, run) => setConfirm({ title, text, run });

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!trip) return <Box sx={{ ...pagePaddingSx, display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box>;

    const upcoming = ["open", "full"].includes(trip.status);
    const joined = trip.myPlaces > 0;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />} onClick={() => navigate(trip.isDriver ? "/driver/trips?tab=mine" : joined ? "/driver/trips?tab=joined" : "/driver/trips")} sx={{ mb: 1.5 }}>
                {t("driverApp.trips.title", "Shared city to city trips")}
            </Button>

            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "18px", mb: 2.5 }}>
                <Stack direction="row" spacing={1.25} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Typography variant="h5" sx={{ fontWeight: 900 }}>{cityName(trip.fromCity, lang)}</Typography>
                    <EastRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />
                    <Typography variant="h5" sx={{ fontWeight: 900 }}>{cityName(trip.toCity, lang)}</Typography>
                    <Chip label={t(`driverApp.trips.status.${trip.status}`, trip.status)} sx={{ fontWeight: 800 }} color={trip.status === "open" ? "success" : trip.status === "cancelled" ? "error" : "default"} />
                </Stack>
                <Typography sx={{ mt: 1, fontWeight: 700 }}>{formatDateTime(trip.departureAt, lang)}</Typography>
                {trip.meetingPoint && <Typography sx={{ color: "text.secondary" }}>{t("driverApp.trips.meetAt", "Meeting point: {{place}}", { place: trip.meetingPoint })}</Typography>}
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap" }}>
                    <Chip icon={<EventSeatRoundedIcon />} label={t("driverApp.trips.placesOf", "{{left}} of {{total}} places left", { left: trip.placesLeft, total: trip.places })} />
                    <Chip label={`${money(t, trip.pricePerPerson, lang)} ${t("driverApp.trips.perPerson", "per person")}`} sx={{ fontWeight: 800, bgcolor: "tint.FEF9C3" }} />
                    <Chip variant="outlined" label={trip.luggage ? t("driverApp.trips.luggageOk", "Luggage accepted") : t("driverApp.trips.noLuggage", "No big luggage")} />
                </Stack>
                {trip.note && <Typography sx={{ mt: 1.5, color: "text.secondary", overflowWrap: "anywhere" }}>“{trip.note}”</Typography>}
            </Paper>

            {actionError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError("")}>{actionError}</Alert>}

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.3fr) minmax(0,1fr)" }, gap: 2.5, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {/* Traveller */}
                    {!trip.isDriver && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            {joined ? (
                                <Stack spacing={1.5}>
                                    <Alert severity="success">{t("driverApp.trips.joinedText", "You booked {{count}} place(s). Call the driver to confirm the meeting point.", { count: trip.myPlaces })}</Alert>
                                    {trip.contact && <ContactButtons contact={trip.contact} />}
                                    {upcoming && (
                                        <Button color="error" variant="outlined" disabled={busy} onClick={() => ask(t("driverApp.trips.leaveTitle", "Leave this trip?"), t("driverApp.trips.leaveText", "Your places become free for other travellers."), () => act(() => axiosInstance.post(`/driver/trips/${trip.id}/leave`)))}>
                                            {t("driverApp.trips.leave", "Leave the trip")}
                                        </Button>
                                    )}
                                    {trip.status === "completed" && !trip.rated?.driver && (
                                        <Button variant="contained" startIcon={<StarRoundedIcon />} onClick={() => setRate({ name: fullName(trip.driver) })}>{t("driverApp.rate.driver", "Rate your driver")}</Button>
                                    )}
                                </Stack>
                            ) : trip.status === "open" ? (
                                <Stack spacing={2}>
                                    <Typography sx={{ fontWeight: 800 }}>{t("driverApp.trips.joinTitle", "Book places")}</Typography>
                                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                                        {Array.from({ length: Math.min(trip.placesLeft, 6) }, (_, index) => index + 1).map((count) => (
                                            <Chip key={count} label={count} clickable color={places === count ? "primary" : "default"} variant={places === count ? "filled" : "outlined"} onClick={() => setPlaces(count)} sx={{ minWidth: 44, fontWeight: 700 }} />
                                        ))}
                                    </Stack>
                                    <TextField size="small" label={t("driverApp.trips.joinNote", "Message to the driver (optional)")} value={note} onChange={(event) => setNote(event.target.value)} inputProps={{ maxLength: 200 }} />
                                    <Typography sx={{ fontWeight: 800 }}>{t("driverApp.trips.total", "Total: {{price}}", { price: money(t, trip.pricePerPerson * places, lang) })}</Typography>
                                    <Button variant="contained" size="large" disabled={busy} onClick={() => act(() => axiosInstance.post(`/driver/trips/${trip.id}/join`, { places, note }))}>
                                        {t("driverApp.trips.join", "Join this trip")}
                                    </Button>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("driverApp.trips.payHint", "You pay the driver in cash. His phone appears once you join.")}</Typography>
                                </Stack>
                            ) : (
                                <Alert severity="info">{trip.status === "full" ? t("driverApp.trips.fullText", "This trip is full.") : t("driverApp.trips.closedText", "This trip is closed.")}</Alert>
                            )}
                        </Paper>
                    )}

                    {/* Driver: passengers */}
                    {trip.isDriver && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("driverApp.trips.passengers", "{{count}} passenger(s)", { count: trip.passengers?.length || 0 })}</Typography>
                            <Stack spacing={1.5}>
                                {(trip.passengers || []).map((passenger) => (
                                    <Paper key={passenger.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                                        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                                            <DriverAvatar person={passenger} size={40} />
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontWeight: 700 }}>{passenger.name}</Typography>
                                                <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("driverApp.trips.placesCount", "{{count}} place(s)", { count: passenger.places })}{passenger.note ? ` · “${passenger.note}”` : ""}</Typography>
                                            </Box>
                                            {upcoming && (
                                                <IconButton
                                                    aria-label={t("driverApp.trips.remove", "Remove")}
                                                    onClick={() => ask(t("driverApp.trips.removeTitle", "Remove this passenger?"), t("driverApp.trips.removeText", "He is told and his places become free."), () => act(() => axiosInstance.delete(`/driver/trips/${trip.id}/passengers/${passenger.id}`)))}
                                                >
                                                    <PersonRemoveRoundedIcon />
                                                </IconButton>
                                            )}
                                            {trip.status === "completed" && !passenger.rated && (
                                                <Button size="small" startIcon={<StarRoundedIcon />} onClick={() => setRate({ userId: passenger.userId, name: passenger.name })}>{t("driverApp.rate.short", "Rate")}</Button>
                                            )}
                                        </Stack>
                                        {passenger.contact && <Box sx={{ mt: 1 }}><ContactButtons contact={passenger.contact} size="small" /></Box>}
                                        <Box sx={{ mt: 0.5 }}>
                                            <ReportButton role="client" userId={passenger.userId} name={passenger.name} tripId={trip.id} size="small" fullWidth={false} />
                                        </Box>
                                    </Paper>
                                ))}
                                {!trip.passengers?.length && <Typography sx={{ color: "text.secondary" }}>{t("driverApp.trips.noPassenger", "No passenger yet. Travellers see your trip in the search.")}</Typography>}
                            </Stack>
                        </Paper>
                    )}
                </Stack>

                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {trip.meetingLocation && (
                        <Paper variant="outlined" sx={{ p: 2, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("driverApp.trips.meetingOnMap", "Meeting point on the map")}</Typography>
                            <PlacesMap places={[{ ...trip.meetingLocation, color: "#16A34A", label: trip.meetingPoint || t("driverApp.trips.meetingPoint", "Meeting point"), pin: true }]} legend={false} height={230} />
                            <Typography
                                component="a"
                                variant="body2"
                                href={`https://www.google.com/maps?q=${trip.meetingLocation.lat},${trip.meetingLocation.lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{ color: "primary.main", display: "inline-block", mt: 1, fontWeight: 600 }}
                            >
                                {t("driverApp.ride.openMap", "Open in Google Maps")}
                            </Typography>
                        </Paper>
                    )}
                    {trip.driver && (
                        <Paper variant="outlined" onClick={() => navigate(`/driver/${trip.driverId}`)} sx={{ p: 2, borderRadius: "16px", cursor: "pointer" }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <DriverAvatar person={trip.driver} size={52} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800 }}>{fullName(trip.driver)}</Typography>
                                    <RatingLine rating={trip.driver.rating} rides={trip.driver.completedRides} />
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{carText(t, trip.driver.car)}</Typography>
                                </Box>
                            </Stack>
                        </Paper>
                    )}
                    {!trip.isDriver && joined && trip.driver && (
                        <ReportButton role="driver" userId={trip.driver.userId} name={fullName(trip.driver)} tripId={trip.id} />
                    )}
                    {trip.isDriver && (
                        <Stack spacing={1}>
                            {upcoming && <Button variant="outlined" startIcon={<EditRoundedIcon />} onClick={() => navigate(`/driver/trips/${trip.id}/edit`)}>{t("driverApp.trips.edit", "Change the trip")}</Button>}
                            {upcoming && <Button variant="contained" disabled={busy} onClick={() => act(() => axiosInstance.post(`/driver/trips/${trip.id}/status`, { status: "departed" }))}>{t("driverApp.trips.markDeparted", "We left")}</Button>}
                            {["open", "full", "departed"].includes(trip.status) && (
                                <Button variant="contained" color="success" disabled={busy} onClick={() => act(() => axiosInstance.post(`/driver/trips/${trip.id}/status`, { status: "completed" }))}>{t("driverApp.trips.markCompleted", "Trip finished")}</Button>
                            )}
                            {upcoming && (
                                <Button color="error" disabled={busy} onClick={() => ask(t("driverApp.trips.cancelTitle", "Cancel this trip?"), t("driverApp.trips.cancelText", "Every passenger is told."), () => act(() => axiosInstance.post(`/driver/trips/${trip.id}/status`, { status: "cancelled" })))}>
                                    {t("driverApp.trips.cancel", "Cancel the trip")}
                                </Button>
                            )}
                        </Stack>
                    )}
                </Stack>
            </Box>

            <Dialog open={Boolean(confirm)} onClose={() => setConfirm(null)}>
                <DialogTitle>{confirm?.title}</DialogTitle>
                <DialogContent><Typography>{confirm?.text}</Typography></DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)}>{t("driverApp.actions.keep", "Keep it")}</Button>
                    <Button color="error" variant="contained" onClick={() => { const run = confirm.run; setConfirm(null); run(); }}>{t("driverApp.actions.confirm", "Confirm")}</Button>
                </DialogActions>
            </Dialog>
            <RateDialog
                open={Boolean(rate)}
                url={`/driver/trips/${trip.id}/review`}
                body={rate?.userId ? { userId: rate.userId } : {}}
                title={rate?.userId ? t("driverApp.rate.passenger", "Rate {{name}}", { name: rate?.name }) : t("driverApp.rate.driver", "Rate your driver")}
                onClose={() => setRate(null)}
                onDone={() => {
                    setRate(null);
                    load();
                }}
            />
        </Box>
    );
}
