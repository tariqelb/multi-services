// src/Apps/Transporter/Trips/TripDetailsPage.jsx
//
// /transporter/trips/:id — one return trip.
//   client       the trip, the transporter, call / WhatsApp, book a place,
//                follow his booking (accepted: the job page)
//   transporter  bookings to accept (price) or refuse, counters, change,
//                full / space again, cancel, post it again on another date
// API: /api/transporter/trips/:id (+ /book, /status, /contact), /api/transporter/trips/bookings/:id/...

import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Paper, Stack, TextField, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import EventRoundedIcon from "@mui/icons-material/EventRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import RepeatRoundedIcon from "@mui/icons-material/RepeatRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import ConfirmationNumberRoundedIcon from "@mui/icons-material/ConfirmationNumberRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import PhoneInTalkOutlinedIcon from "@mui/icons-material/PhoneInTalkOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import BlockRoundedIcon from "@mui/icons-material/BlockRounded";
import DoorFrontOutlinedIcon from "@mui/icons-material/DoorFrontOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import ContactButtons from "../Components/ContactButtons";
import TransporterAvatar from "../Components/TransporterAvatar";
import RatingLine from "../Components/RatingLine";
import useTransporterLive from "../useTransporterLive";
import {
    BOOKING_COLORS,
    TRIP_STATUS_COLORS,
    bookingStatusLabel,
    cityName,
    featureLabel,
    formatDateTime,
    fullName,
    kg,
    langOf,
    money,
    pickupLabel,
    serviceLabel,
    tripPriceText,
    tripStatusLabel,
    vehicleLabel,
} from "../transporterFormat";
import TripRoute from "./TripRoute";
import SpaceBar from "./SpaceBar";
import BookTripDialog from "./BookTripDialog";

const card = { p: { xs: 2, sm: 2.5 }, borderRadius: "16px" };

/** What a booking is: "Casablanca → Agadir · Parcels · 40 kg · 3 items". */
function BookingLines({ booking, lang, t }) {
    return (
        <>
            <Typography sx={{ fontWeight: 800 }}>
                {cityName(booking.fromCity, lang)} → {cityName(booking.toCity, lang)}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {[serviceLabel(t, booking.category), booking.weightKg ? kg(t, booking.weightKg, lang) : "", booking.items ? t("transporterApp.trips.itemsCount", "{{count}} item(s)", { count: booking.items }) : ""].filter(Boolean).join(" · ")}
            </Typography>
            {booking.description && <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>{booking.description}</Typography>}
            {booking.door && (
                <Stack direction="row" spacing={0.75} sx={{ mt: 0.5, alignItems: "flex-start", color: "text.secondary" }}>
                    <DoorFrontOutlinedIcon sx={{ fontSize: 18, mt: 0.25 }} />
                    <Typography variant="body2">{[booking.pickupAddress, booking.destinationAddress].filter(Boolean).join(" → ") || t("transporterApp.trips.doorAskFree", "Door to door")}</Typography>
                </Stack>
            )}
            {booking.message && <Typography variant="body2" sx={{ mt: 0.75, fontStyle: "italic", overflowWrap: "anywhere" }}>“{booking.message}”</Typography>}
        </>
    );
}

export default function TripDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const rtl = i18n.dir?.() === "rtl";
    const navigate = useNavigate();
    const location = useLocation();
    const [trip, setTrip] = useState(null);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [busy, setBusy] = useState(false);
    const [booking, setBooking] = useState(false);
    const [answer, setAnswer] = useState(null); // { booking, accept }
    const [answerText, setAnswerText] = useState("");
    const [answerPrice, setAnswerPrice] = useState("");
    const [confirm, setConfirm] = useState(null); // { title, text, run, color }
    const [notice, setNotice] = useState(location.state?.posted ? location.state : null);

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/transporter/trips/${id}`);
            setTrip(data.trip);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.trips.notFound", "Trip not found."));
        }
    }, [id, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useTransporterLive(load, { match: (payload) => payload.tripId === id });

    const act = async (fn) => {
        try {
            setBusy(true);
            setActionError("");
            await fn();
            await load();
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || t("transporterApp.trips.actionFailed", "Something went wrong. Please try again."));
            await load();
        } finally {
            setBusy(false);
        }
    };
    const ask = (title, text, run, color = "primary") => setConfirm({ title, text, run, color });
    const countContact = (channel) => axiosInstance.post(`/transporter/trips/${id}/contact`, { channel }).catch(() => {});

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!trip) return <Box sx={{ ...pagePaddingSx, display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box>;

    const color = TRIP_STATUS_COLORS[trip.status] || "#64748B";
    const upcoming = ["open", "full"].includes(trip.status);
    const mine = trip.myBooking;
    const pending = (trip.bookings || []).filter((item) => item.status === "pending");
    const others = (trip.bookings || []).filter((item) => item.status !== "pending");

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1040, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: rtl ? "scaleX(-1)" : "none" }} />} onClick={() => navigate(trip.isOwner ? "/transporter/my-trips" : mine ? "/transporter/bookings" : "/transporter/trips")} sx={{ mb: 1.5 }}>
                {trip.isOwner ? t("transporterApp.nav.myTrips", "My return trips") : mine ? t("transporterApp.nav.bookings", "My bookings") : t("transporterApp.trips.title", "Return trips")}
            </Button>

            {notice && (
                <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>
                    {notice.reached
                        ? t("transporterApp.trips.postedReached", "Your trip is online. {{count}} client(s) looking for this way were told.", { count: notice.reached })
                        : t("transporterApp.trips.posted", "Your trip is online. Clients going this way can book it or call you.")}
                </Alert>
            )}

            <Paper variant="outlined" sx={{ ...card, mb: 2.5 }}>
                <Stack direction="row" spacing={1.25} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Box sx={{ minWidth: 0, flex: "1 1 auto" }}>
                        <TripRoute trip={trip} size="1.45rem" wrap />
                    </Box>
                    <Chip label={tripStatusLabel(t, trip.status)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                </Stack>
                <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: "center" }}>
                    <EventRoundedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                    <Typography sx={{ fontWeight: 700 }}>
                        {formatDateTime(trip.departureAt, lang)}
                        {trip.flexibleDays ? ` · ${t("transporterApp.trips.flexibleText", "flexible ± {{count}} day(s)", { count: trip.flexibleDays })}` : ""}
                    </Typography>
                </Stack>
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap" }}>
                    <Chip icon={<LocalShippingRoundedIcon />} label={vehicleLabel(t, trip.vehicleType)} />
                    {(trip.features || []).map((feature) => <Chip key={feature} variant="outlined" label={featureLabel(t, feature)} />)}
                    {trip.volumeM3 ? <Chip variant="outlined" label={`${trip.volumeM3} m³`} /> : null}
                    <Chip variant="outlined" icon={<DoorFrontOutlinedIcon />} label={pickupLabel(t, trip.pickup)} />
                    {trip.repeatWeekly && <Chip variant="outlined" icon={<RepeatRoundedIcon />} label={t("transporterApp.trips.weekly", "Every week")} />}
                </Stack>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1.3fr 1fr" }, gap: 2, mt: 2, alignItems: "center" }}>
                    <SpaceBar trip={trip} showTotal />
                    <Box sx={{ textAlign: { sm: "end" } }}>
                        {trip.price?.lastCallOn && <Chip size="small" icon={<BoltRoundedIcon />} label={t("transporterApp.trips.lastCallOn", "Last call price")} sx={{ mb: 0.5, bgcolor: "tint.FEF3C7", color: "tintText.92400E", fontWeight: 800, "& .MuiChip-icon": { color: "#D97706" } }} />}
                        <Typography sx={{ fontWeight: 900, fontSize: "1.35rem" }}>{tripPriceText(t, trip.price, lang)}</Typography>
                        {trip.price?.lastCallOn && trip.price.amount ? (
                            <Typography variant="caption" sx={{ color: "text.secondary", textDecoration: "line-through" }}>{tripPriceText(t, { mode: trip.price.mode, amount: trip.price.amount }, lang)}</Typography>
                        ) : null}
                        {trip.pickup !== "depot" && trip.doorFee ? <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>{t("transporterApp.trips.doorFeeText", "Door to door: +{{value}}", { value: money(t, trip.doorFee, lang) })}</Typography> : null}
                    </Box>
                </Box>
                <Divider sx={{ my: 2 }} />
                <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.75 }}>{t("transporterApp.trips.takes", "Takes")}</Typography>
                <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                    {(trip.goods || []).length ? trip.goods.map((item) => <Chip key={item} size="small" label={serviceLabel(t, item)} sx={{ bgcolor: "tint.E0F2FE" }} />) : <Chip size="small" label={t("transporterApp.trips.anything", "Anything")} sx={{ bgcolor: "tint.E0F2FE" }} />}
                </Stack>
                {trip.refused && <Typography variant="body2" sx={{ mt: 1, color: "#B91C1C" }}>{t("transporterApp.trips.refusedText", "Does not take: {{text}}", { text: trip.refused })}</Typography>}
                {trip.note && <Typography sx={{ mt: 1.5, color: "text.secondary", overflowWrap: "anywhere" }}>“{trip.note}”</Typography>}
            </Paper>

            {actionError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError("")}>{actionError}</Alert>}

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.35fr) minmax(0,1fr)" }, gap: 2.5, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {/* Client */}
                    {!trip.isOwner && (
                        <Paper variant="outlined" sx={card}>
                            {mine && ["pending", "accepted"].includes(mine.status) ? (
                                <Stack spacing={1.5}>
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                        <ConfirmationNumberRoundedIcon sx={{ color: BOOKING_COLORS[mine.status] }} />
                                        <Typography sx={{ fontWeight: 800, flex: 1 }}>{t("transporterApp.trips.yourBooking", "Your booking")}</Typography>
                                        <Chip size="small" label={bookingStatusLabel(t, mine.status)} sx={{ fontWeight: 800, bgcolor: `${BOOKING_COLORS[mine.status]}1A`, color: BOOKING_COLORS[mine.status] }} />
                                    </Stack>
                                    <BookingLines booking={mine} lang={lang} t={t} />
                                    {mine.price != null && <Typography sx={{ fontWeight: 800 }}>{money(t, mine.price, lang)}</Typography>}
                                    {mine.answer && <Alert severity="info">{mine.answer}</Alert>}
                                    {mine.status === "pending" ? (
                                        <>
                                            <Alert severity="info">{t("transporterApp.trips.pendingHint", "The transporter accepts or refuses. You are told at once; you can also call him.")}</Alert>
                                            <Button color="error" variant="outlined" disabled={busy} onClick={() => ask(t("transporterApp.trips.withdrawTitle", "Withdraw your booking?"), t("transporterApp.trips.withdrawText", "The transporter will not see it any more."), () => act(() => axiosInstance.post(`/transporter/trips/bookings/${mine.id}/cancel`)), "error")}>
                                                {t("transporterApp.trips.withdraw", "Withdraw my booking")}
                                            </Button>
                                        </>
                                    ) : (
                                        <Button variant="contained" onClick={() => navigate(`/transporter/requests/${mine.requestId}`)}>
                                            {t("transporterApp.trips.followJob", "Follow my transport")}
                                        </Button>
                                    )}
                                </Stack>
                            ) : trip.bookable ? (
                                <Stack spacing={1.5}>
                                    {mine && <Alert severity={mine.status === "refused" ? "warning" : "info"}>{bookingStatusLabel(t, mine.status)}{mine.answer ? ` — ${mine.answer}` : ""}</Alert>}
                                    <Typography sx={{ fontWeight: 800 }}>{t("transporterApp.trips.sendTitle", "Send something on this trip")}</Typography>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("transporterApp.trips.sendHint", "Say what you send and between which cities. The transporter accepts with the final price; then you follow it like any transport.")}
                                    </Typography>
                                    <Button variant="contained" size="large" startIcon={<ConfirmationNumberRoundedIcon />} onClick={() => setBooking(true)}>
                                        {t("transporterApp.trips.book", "Book a place")}
                                    </Button>
                                </Stack>
                            ) : (
                                <Stack spacing={1.5}>
                                    <Alert severity="info">{t("transporterApp.trips.closed", "This trip cannot be booked any more.")}</Alert>
                                    <Button variant="outlined" onClick={() => navigate(`/transporter/trips?from=${encodeURIComponent(trip.fromCity)}&to=${encodeURIComponent(trip.toCity)}`)}>
                                        {t("transporterApp.trips.otherTrips", "Other trips on this way")}
                                    </Button>
                                </Stack>
                            )}
                        </Paper>
                    )}

                    {/* Transporter: bookings */}
                    {trip.isOwner && (
                        <Paper variant="outlined" sx={card}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("transporterApp.trips.bookingsTitle", "Bookings")}</Typography>
                            {!trip.bookings?.length && <Typography sx={{ color: "text.secondary" }}>{t("transporterApp.trips.noBookings", "No booking yet. Clients going this way see your trip, and those with an alert on this route were told.")}</Typography>}
                            <Stack spacing={1.5} divider={<Divider flexItem />}>
                                {[...pending, ...others].map((item) => (
                                    <Box key={item.id}>
                                        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mb: 1 }}>
                                            <TransporterAvatar person={item.client} size={38} />
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Typography sx={{ fontWeight: 700 }} noWrap>{item.client?.name}</Typography>
                                                <RatingLine rating={item.client?.rating} size="caption" />
                                            </Box>
                                            <Chip size="small" label={item.status === "pending" ? t("transporterApp.trips.waitingYou", "Waiting for your answer") : bookingStatusLabel(t, item.status)} sx={{ fontWeight: 800, bgcolor: `${BOOKING_COLORS[item.status]}1A`, color: BOOKING_COLORS[item.status] }} />
                                        </Stack>
                                        <BookingLines booking={item} lang={lang} t={t} />
                                        <Typography variant="body2" sx={{ mt: 0.75, fontWeight: 800 }}>
                                            {item.price != null ? money(t, item.price, lang) : t("transporterApp.trips.priceAgree", "Price to agree")}
                                            <Typography component="span" variant="caption" sx={{ color: "text.secondary", fontWeight: 400 }}> · {formatDateTime(item.createdAt, lang)}</Typography>
                                        </Typography>
                                        {item.status === "pending" && upcoming && (
                                            <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
                                                <Button variant="contained" color="success" disabled={busy} onClick={() => (setAnswer({ booking: item, accept: true }), setAnswerPrice(item.price != null ? String(item.price) : ""), setAnswerText(""))}>
                                                    {t("transporterApp.trips.accept", "Accept")}
                                                </Button>
                                                <Button variant="outlined" color="error" disabled={busy} onClick={() => (setAnswer({ booking: item, accept: false }), setAnswerText(""))}>
                                                    {t("transporterApp.trips.refuse", "Refuse")}
                                                </Button>
                                            </Stack>
                                        )}
                                        {item.status === "accepted" && item.requestId && (
                                            <Button size="small" sx={{ mt: 1 }} onClick={() => navigate(`/transporter/requests/${item.requestId}`)}>
                                                {t("transporterApp.trips.openJob", "Open the job (phone, steps, chat)")}
                                            </Button>
                                        )}
                                    </Box>
                                ))}
                            </Stack>
                        </Paper>
                    )}
                </Stack>

                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {trip.transporter && (
                        <Paper variant="outlined" sx={card}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => navigate(`/transporter/${trip.transporterId}`)}>
                                <TransporterAvatar person={trip.transporter} size={52} online={trip.transporter.available} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(trip.transporter)}</Typography>
                                    <RatingLine rating={trip.transporter.rating} rides={trip.transporter.completedJobs} />
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                        {vehicleLabel(t, trip.transporter.vehicle?.type)} · {cityName(trip.transporter.baseCity, lang)}
                                    </Typography>
                                </Box>
                            </Stack>
                            {!trip.isOwner && trip.contact && upcoming && (
                                <Box sx={{ mt: 2 }}>
                                    <ContactButtons contact={trip.contact} fullWidth onContact={countContact} />
                                </Box>
                            )}
                            <Button fullWidth sx={{ mt: 1.5 }} onClick={() => navigate(`/transporter/${trip.transporterId}`)}>
                                {t("transporterApp.trips.seeProfile", "See his profile and reviews")}
                            </Button>
                        </Paper>
                    )}

                    {trip.isOwner && (
                        <Paper variant="outlined" sx={card}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("transporterApp.trips.yourTrip", "Your trip")}</Typography>
                            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, mb: 2 }}>
                                {[
                                    { icon: <VisibilityOutlinedIcon />, value: trip.stats?.views, label: t("transporterApp.trips.statViews", "Views") },
                                    { icon: <PhoneInTalkOutlinedIcon />, value: trip.stats?.contacts, label: t("transporterApp.trips.statContacts", "Calls / WhatsApp") },
                                    { icon: <ConfirmationNumberRoundedIcon />, value: trip.stats?.bookings, label: t("transporterApp.trips.statBookings", "Bookings") },
                                    { icon: <NotificationsActiveOutlinedIcon />, value: trip.stats?.alerted, label: t("transporterApp.trips.statAlerted", "Clients told") },
                                ].map((stat) => (
                                    <Box key={stat.label} sx={{ p: 1.25, borderRadius: 2, bgcolor: "neutral.100" }}>
                                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color: "tintText.0E7490" }}>
                                            {stat.icon}
                                            <Typography sx={{ fontWeight: 900, fontSize: "1.2rem", color: "text.primary" }}>{stat.value || 0}</Typography>
                                        </Stack>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{stat.label}</Typography>
                                    </Box>
                                ))}
                            </Box>
                            <Stack spacing={1}>
                                {upcoming && (
                                    <Button variant="outlined" startIcon={<EditRoundedIcon />} onClick={() => navigate(`/transporter/trips/${trip.id}/edit`)}>
                                        {t("transporterApp.trips.edit", "Change the trip")}
                                    </Button>
                                )}
                                {trip.status === "open" && (
                                    <Button variant="outlined" startIcon={<DoneAllRoundedIcon />} disabled={busy} onClick={() => act(() => axiosInstance.post(`/transporter/trips/${trip.id}/status`, { status: "full" }))}>
                                        {t("transporterApp.trips.markFull", "My vehicle is full")}
                                    </Button>
                                )}
                                {trip.status === "full" && (
                                    <Button variant="outlined" disabled={busy} onClick={() => act(() => axiosInstance.post(`/transporter/trips/${trip.id}/status`, { status: "open" }))}>
                                        {t("transporterApp.trips.reopen", "I have space again")}
                                    </Button>
                                )}
                                <Button variant="outlined" startIcon={<ContentCopyRoundedIcon />} onClick={() => navigate(`/transporter/trips/new?from=${trip.id}`)}>
                                    {t("transporterApp.trips.repost", "Post it again on another date")}
                                </Button>
                                {upcoming && (
                                    <Button
                                        color="error"
                                        startIcon={<BlockRoundedIcon />}
                                        disabled={busy}
                                        onClick={() =>
                                            ask(
                                                t("transporterApp.trips.cancelTitle", "Cancel this trip?"),
                                                t("transporterApp.trips.cancelText", "Waiting bookings are refused and the clients you accepted are told. Jobs already on the road stay."),
                                                () => act(() => axiosInstance.post(`/transporter/trips/${trip.id}/status`, { status: "cancelled" })),
                                                "error"
                                            )
                                        }
                                    >
                                        {t("transporterApp.trips.cancelTrip", "Cancel the trip")}
                                    </Button>
                                )}
                            </Stack>
                        </Paper>
                    )}
                </Stack>
            </Box>

            {booking && (
                <BookTripDialog
                    trip={trip}
                    open
                    onClose={() => setBooking(false)}
                    onBooked={async () => {
                        setBooking(false);
                        await load();
                    }}
                />
            )}

            <Dialog open={Boolean(answer)} onClose={() => setAnswer(null)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 800 }}>{answer?.accept ? t("transporterApp.trips.acceptTitle", "Accept this booking") : t("transporterApp.trips.refuseTitle", "Refuse this booking")}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{ pt: 1 }}>
                        {answer?.accept && (
                            <TextField
                                type="number"
                                label={t("transporterApp.trips.finalPrice", "Final price (MAD)")}
                                value={answerPrice}
                                onChange={(event) => setAnswerPrice(event.target.value)}
                                helperText={t("transporterApp.trips.finalPriceHint", "Leave empty to agree on it by phone.")}
                                inputProps={{ min: 1 }}
                            />
                        )}
                        <TextField
                            multiline
                            minRows={2}
                            label={t("transporterApp.trips.answer", "A word for the client (optional)")}
                            placeholder={answer?.accept ? t("transporterApp.trips.answerAcceptHint", "e.g. Bring it to Derb Omar on Sunday before 7 am") : t("transporterApp.trips.answerRefuseHint", "e.g. Not enough space for a fridge")}
                            value={answerText}
                            onChange={(event) => setAnswerText(event.target.value)}
                            inputProps={{ maxLength: 300 }}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setAnswer(null)}>{t("transporterApp.actions.back", "Back")}</Button>
                    <Button
                        variant="contained"
                        color={answer?.accept ? "success" : "error"}
                        disabled={busy}
                        onClick={async () => {
                            const current = answer;
                            setAnswer(null);
                            await act(() =>
                                current.accept
                                    ? axiosInstance.post(`/transporter/trips/bookings/${current.booking.id}/accept`, { price: answerPrice, answer: answerText })
                                    : axiosInstance.post(`/transporter/trips/bookings/${current.booking.id}/refuse`, { answer: answerText })
                            );
                        }}
                    >
                        {answer?.accept ? t("transporterApp.trips.accept", "Accept") : t("transporterApp.trips.refuse", "Refuse")}
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={Boolean(confirm)} onClose={() => setConfirm(null)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 800 }}>{confirm?.title}</DialogTitle>
                <DialogContent>
                    <Typography>{confirm?.text}</Typography>
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setConfirm(null)}>{t("transporterApp.actions.keep", "Keep it")}</Button>
                    <Button
                        variant="contained"
                        color={confirm?.color || "primary"}
                        onClick={async () => {
                            const run = confirm.run;
                            setConfirm(null);
                            await run();
                        }}
                    >
                        {t("transporterApp.trips.confirm", "Yes")}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
