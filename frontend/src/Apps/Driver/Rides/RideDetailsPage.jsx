// src/Apps/Driver/Rides/RideDetailsPage.jsx
//
// /driver/rides/:id — one ride request, seen by
//   the client          waiting for prices (live), accept / decline, then the ride
//   a driver            sends or changes his price
//   the chosen driver   client's phone, steps (on my way, arrived, started, finished)
// Live: the page refreshes on "driver:update" events, and every 15 s while active.
// Chat: the client and each driver talk (price, time, parcel); a booked ride
// is confirmed ahead by the chosen driver.

import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Divider,
    LinearProgress,
    Link,
    Paper,
    Stack,
    Step,
    StepLabel,
    Stepper,
    TextField,
    Typography,
} from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import Badge from "@mui/material/Badge";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import CancelDialog from "../Components/CancelDialog";
import ContactButtons from "../Components/ContactButtons";
import DriverAvatar from "../Components/DriverAvatar";
import RateDialog from "../Components/RateDialog";
import RatingLine from "../Components/RatingLine";
import RideSummary from "../Components/RideSummary";
import useDriverLive from "../useDriverLive";
import useLiveSharing from "../useLiveSharing";
import RideLiveMap from "../Components/RideLiveMap";
import PlacesMap from "../Components/PlacesMap";
import ReportButton from "../Components/ReportButton";
import RideChat, { RideChatDialog } from "../Components/RideChat";
import useRideThreads from "../Components/useRideThreads";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import LocationDisabledRoundedIcon from "@mui/icons-material/LocationDisabledRounded";
import {
    CANCEL_REASONS_CLIENT,
    CANCEL_REASONS_DRIVER,
    NEXT_STEP,
    RIDE_STEPS,
    carText,
    formatDateTime,
    fullName,
    isParcel,
    langOf,
    mmss,
    money,
    reasonLabel,
    requestStatusLabel,
    stepLabel,
    toneOf,
    useCountdown,
} from "../driverFormat";
import { locationJob, startLocationJob, stopLocationJob } from "../../../native/backgroundLocation";
import useKeepAwake from "../../../native/useKeepAwake";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";

const TONE_COLORS = { info: "#2563EB", success: "#16A34A", warning: "#D97706", error: "#DC2626", default: "#64748B" };
const isLive = (request) => request && (request.status === "open" || (request.status === "accepted" && !["completed", "cancelled"].includes(request.rideStatus)));
const LIVE_STEPS = ["accepted", "onTheWay", "arrived", "started"];
const rideGoingOn = (request) => request?.status === "accepted" && LIVE_STEPS.includes(request.rideStatus);

/** Driver side: is his position reaching the client? */
function SharingChip({ sharing }) {
    const { t } = useTranslation();
    if (sharing.status === "off") return null;
    const map = {
        waiting: { color: "default", text: t("driverApp.live.sharingWaiting", "Getting your position…"), icon: <MyLocationRoundedIcon /> },
        sharing: { color: "success", text: t("driverApp.live.sharing", "Your position is shared with the client"), icon: <MyLocationRoundedIcon /> },
        denied: { color: "error", text: t("driverApp.live.denied", "Position blocked: allow the location for this site so the client can follow you"), icon: <LocationDisabledRoundedIcon /> },
        unavailable: { color: "warning", text: t("driverApp.live.unavailable", "Position not available on this device"), icon: <LocationDisabledRoundedIcon /> },
    }[sharing.status];
    return <Chip color={map.color} variant={sharing.status === "sharing" ? "filled" : "outlined"} icon={map.icon} label={map.text} sx={{ mt: 1.5, maxWidth: "100%", height: "auto", "& .MuiChip-label": { whiteSpace: "normal", py: 0.5 } }} />;
}

function Card({ children, sx }) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", ...sx }}>
            {children}
        </Paper>
    );
}

function RideStepper({ request }) {
    const { t } = useTranslation();
    if (request.rideStatus === "cancelled") return null;
    const active = RIDE_STEPS.indexOf(request.rideStatus);
    return (
        <Stepper activeStep={request.rideStatus === "completed" ? RIDE_STEPS.length : active} alternativeLabel sx={{ "& .MuiStepLabel-label": { fontSize: { xs: "0.7rem", sm: "0.8rem" } } }}>
            {RIDE_STEPS.map((step) => (
                <Step key={step}>
                    <StepLabel>{stepLabel(t, step, request.service)}</StepLabel>
                </Step>
            ))}
        </Stepper>
    );
}

function ChatButton({ unread = 0, onClick }) {
    const { t } = useTranslation();
    return (
        <Button color="inherit" onClick={onClick} startIcon={<Badge color="error" badgeContent={unread} max={9}><ChatBubbleOutlineRoundedIcon /></Badge>}>
            {t("driverApp.chat.write", "Messages")}
        </Button>
    );
}

function OfferCard({ offer, onAccept, onDecline, busy, onChat, unread = 0 }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const driver = offer.driver;
    return (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: "14px", borderColor: offer.status === "accepted" ? "success.main" : "divider", opacity: offer.status === "declined" ? 0.55 : 1 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flex: 1, minWidth: 0 }}>
                    <DriverAvatar person={driver} size={52} online={driver?.online} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(driver)}</Typography>
                        <RatingLine rating={driver?.rating} rides={driver?.completedRides} />
                        <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }} noWrap>
                            {[carText(t, driver?.car), driver?.taxiNumber ? `N° ${driver.taxiNumber}` : ""].filter(Boolean).join(" · ")}
                        </Typography>
                    </Box>
                </Stack>
                <Box sx={{ textAlign: { sm: "end" } }}>
                    <Typography sx={{ fontWeight: 900, fontSize: "1.5rem", color: "neutral.900" }}>{money(t, offer.price, lang)}</Typography>
                    {offer.etaMinutes != null && (
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("driverApp.offer.eta", "At the pickup in {{count}} min", { count: offer.etaMinutes })}
                        </Typography>
                    )}
                </Box>
            </Stack>
            {offer.message && (
                <Typography variant="body2" sx={{ mt: 1.25, color: "text.secondary", overflowWrap: "anywhere" }}>“{offer.message}”</Typography>
            )}
            {offer.status === "pending" && onAccept && (
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    {onChat && <ChatButton unread={unread} onClick={onChat} />}
                    <Button color="inherit" startIcon={<CloseRoundedIcon />} onClick={onDecline} disabled={busy}>
                        {t("driverApp.offer.decline", "Decline")}
                    </Button>
                    <Button variant="contained" color="success" startIcon={<CheckRoundedIcon />} onClick={onAccept} disabled={busy}>
                        {t("driverApp.offer.accept", "Accept {{price}}", { price: money(t, offer.price, lang) })}
                    </Button>
                </Stack>
            )}
            {offer.status === "declined" && <Chip size="small" label={t("driverApp.offer.declined", "Declined")} sx={{ mt: 1 }} />}
        </Paper>
    );
}

/* -------------------------------------------------- driver: his price -------------------------------------------------- */

function OfferForm({ request, onSaved }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = request.myOffer;
    const [editing, setEditing] = useState(!mine || mine.status !== "pending");
    // My prices give a suggested price: it pre-fills the field, I can change it.
    const suggestion = request.suggestedPrice || null;
    const [price, setPrice] = useState(mine?.price ? String(mine.price) : suggestion ? String(suggestion.amount) : "");
    const [eta, setEta] = useState(mine?.etaMinutes != null ? String(mine.etaMinutes) : request.when === "now" ? "5" : "");
    const [message, setMessage] = useState(mine?.message || "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const send = async () => {
        try {
            setBusy(true);
            setError("");
            await axiosInstance.post(`/driver/requests/${request.id}/offers`, { price, etaMinutes: eta, message });
            setEditing(false);
            onSaved();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.offer.failed", "Unable to send your price."));
        } finally {
            setBusy(false);
        }
    };
    const withdraw = async () => {
        try {
            setBusy(true);
            await axiosInstance.delete(`/driver/requests/${request.id}/offers/mine`);
            setEditing(true);
            onSaved();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.offer.failed", "Unable to send your price."));
        } finally {
            setBusy(false);
        }
    };

    if (mine?.status === "declined") return <Alert severity="warning">{t("driverApp.offer.youWereDeclined", "The client declined your price.")}</Alert>;

    if (mine?.status === "pending" && !editing) {
        return (
            <Stack spacing={1.5}>
                <Alert severity="success" icon={<SendRoundedIcon />}>
                    {t("driverApp.offer.sent", "Your price was sent: {{price}}. The client is choosing.", { price: money(t, mine.price, lang) })}
                </Alert>
                <Stack direction="row" spacing={1}>
                    <Button variant="outlined" onClick={() => setEditing(true)}>{t("driverApp.offer.change", "Change my price")}</Button>
                    <Button color="error" onClick={withdraw} disabled={busy}>{t("driverApp.offer.withdraw", "Withdraw")}</Button>
                </Stack>
            </Stack>
        );
    }

    return (
        <Stack spacing={2}>
            <Typography sx={{ fontWeight: 800 }}>{t("driverApp.offer.yourPrice", "Your price for this ride")}</Typography>
            {suggestion ? (
                <Alert
                    severity="info"
                    icon={<PaymentsRoundedIcon />}
                    action={
                        String(suggestion.amount) !== price ? (
                            <Button color="inherit" size="small" onClick={() => setPrice(String(suggestion.amount))}>
                                {t("driverApp.offer.useSuggestion", "Use it")}
                            </Button>
                        ) : null
                    }
                >
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {t("driverApp.offer.suggested", "Suggested price: {{price}}", { price: money(t, suggestion.amount, lang) })}
                    </Typography>
                    <Typography variant="caption" sx={{ display: "block" }}>
                        {suggestion.minimumApplied
                            ? t("driverApp.offer.suggestedMinimum", "Your minimum price (≈ {{km}} km of road).", { km: suggestion.roadKm })
                            : [
                                  t("driverApp.offer.suggestedKm", "≈ {{km}} km × {{perKm}}", { km: suggestion.roadKm, perKm: money(t, suggestion.perKm, lang) }),
                                  suggestion.pickupFee ? t("driverApp.offer.suggestedFee", "+ {{fee}} pickup", { fee: money(t, suggestion.pickupFee, lang) }) : "",
                                  suggestion.nightPercent ? t("driverApp.offer.suggestedNight", "+ {{percent}}% night", { percent: suggestion.nightPercent }) : "",
                              ]
                                  .filter(Boolean)
                                  .join(" ")}
                    </Typography>
                </Alert>
            ) : (
                request.service !== "parcel" &&
                request.distanceKm != null && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {t("driverApp.offer.noPricing", "Tip: set your price per km and get a suggested price for each ride.")}{" "}
                        <Link component={RouterLink} to="/setting?tab=services#taxi-pricing">{t("driverApp.offer.setPrices", "Set my prices")}</Link>
                    </Typography>
                )
            )}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                    type="number"
                    label={t("driverApp.offer.price", "Price (MAD)")}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    inputProps={{ min: 1, max: 20000 }}
                    required
                    sx={{ flex: 1 }}
                />
                <TextField
                    type="number"
                    label={t("driverApp.offer.etaLabel", "Minutes to the pickup")}
                    value={eta}
                    onChange={(event) => setEta(event.target.value)}
                    inputProps={{ min: 0, max: 240 }}
                    sx={{ flex: 1 }}
                />
            </Stack>
            <TextField
                label={t("driverApp.offer.message", "Message (optional)")}
                placeholder={t("driverApp.offer.messageHint", "e.g. White Dacia, I am near the station")}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                inputProps={{ maxLength: 200 }}
            />
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                {mine?.status === "pending" && <Button onClick={() => setEditing(false)}>{t("driverApp.actions.back", "Back")}</Button>}
                <Button variant="contained" startIcon={<SendRoundedIcon />} onClick={send} disabled={busy || !price}>
                    {mine?.status === "pending" ? t("driverApp.offer.update", "Update my price") : t("driverApp.offer.send", "Send my price")}
                </Button>
            </Stack>
        </Stack>
    );
}

/* -------------------------------------------------- page -------------------------------------------------- */

export default function RideDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState("");
    const [cancelOpen, setCancelOpen] = useState(false);
    const [rateOpen, setRateOpen] = useState(false);
    const [chatWith, setChatWith] = useState(null); // client: { driverId, name }

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/driver/requests/${id}`);
            setRequest(data.request);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.ride.notFound", "Ride not found."));
        } finally {
            setLoading(false);
        }
    }, [id, t]);

    useEffect(() => {
        (async () => {
            setLoading(true);
            await load();
        })();
    }, [load]);

    // Live position of the taxi (client): updated from the events, without reloading the page.
    const [live, setLive] = useState(null);
    const [liveSource, setLiveSource] = useState(null);
    if (request && liveSource !== request) {
        setLiveSource(request);
        setLive(request.live || null);
    }
    useDriverLive(
        (payload) => {
            if (payload.type === "ride:location") setLive(payload.live || null);
            else if (payload.type !== "chat:message") load();
        },
        { match: (payload) => payload.requestId === id || payload.type === "poll", pollMs: isLive(request) ? 15000 : 0, enabled: Boolean(request) }
    );
    // Chosen driver: share the position with the client while the ride goes on.
    const sharing = useLiveSharing(request?.id, request?.role === "chosen" && rideGoingOn(request));
    // During the ride (driver and client): the screen stays on.
    useKeepAwake(Boolean(request && rideGoingOn(request)));
    // Android app: keep sharing with the phone locked until the ride ends.
    const sharingOn = Boolean(request?.id && request?.role === "chosen" && rideGoingOn(request));
    useEffect(() => {
        if (!request?.id) return;
        if (sharingOn) startLocationJob("ride", { requestId: request.id });
        else if (locationJob("ride")?.requestId === request.id) stopLocationJob("ride");
    }, [request?.id, sharingOn]);

    // The client's conversations with drivers (unread counts on the prices).
    const isClient = request?.role === "client";
    const { threads, reload: reloadThreads } = useRideThreads(id, Boolean(isClient));
    const unreadOf = (driverId) => threads.find((thread) => thread.driverId === driverId)?.unread || 0;

    const seconds = useCountdown(request?.status === "open" ? request.expiresAt : null);
    // The countdown ran out: read the new status.
    useEffect(() => {
        if (request?.status === "open" && request.when === "now" && seconds === 0) {
            (async () => {
                await load();
            })();
        }
    }, [seconds, request, load]);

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

    if (loading) {
        return (
            <Box sx={{ ...pagePaddingSx, display: "grid", placeItems: "center", minHeight: 300 }}>
                <CircularProgress />
            </Box>
        );
    }
    if (error || !request) {
        return (
            <Box sx={pagePaddingSx}>
                <Alert severity="error" action={<Button onClick={() => navigate("/driver/rides")}>{t("driverApp.nav.myRides", "My rides")}</Button>}>{error}</Alert>
            </Box>
        );
    }

    const role = request.role;
    const tone = toneOf(request);
    const pending = (request.offers || []).filter((offer) => offer.status === "pending");
    const canCancel = request.status === "open" || (request.status === "accepted" && ["accepted", "onTheWay", "arrived"].includes(request.rideStatus));
    const finished = request.rideStatus === "completed";
    const backPath = role === "client" ? "/driver/rides" : "/driver/requests";
    const parcel = isParcel(request);
    // Drivers who wrote without sending a price (yet).
    const offerDrivers = new Set((request.offers || []).map((offer) => offer.driver?.id));
    const otherThreads = threads.filter((thread) => !offerDrivers.has(thread.driverId) && thread.driverId !== request.driver?.id);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />} onClick={() => navigate(backPath)} sx={{ mb: 1.5 }}>
                {role === "client" ? t("driverApp.nav.myRides", "My rides") : t("driverApp.nav.requests", "Ride requests")}
            </Button>

            {/* Header: status */}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", mb: 2 }}>
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                        {parcel
                            ? role === "client"
                                ? t("driverApp.parcel.titleClient", "Your parcel")
                                : t("driverApp.parcel.titleDriver", "Parcel to carry")
                            : role === "client"
                              ? t("driverApp.ride.titleClient", "Your taxi request")
                              : t("driverApp.ride.titleDriver", "Ride request")}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>{formatDateTime(request.createdAt, lang)}</Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Chip label={requestStatusLabel(t, request)} sx={{ fontWeight: 800, bgcolor: `${TONE_COLORS[tone]}1A`, color: TONE_COLORS[tone] }} />
                    {request.status === "open" && request.when === "now" && seconds < 3600 && (
                        <Chip icon={<TimerOutlinedIcon />} label={mmss(seconds)} variant="outlined" />
                    )}
                </Stack>
            </Stack>

            {actionError && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError("")}>{actionError}</Alert>}

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.35fr) minmax(0,1fr)" }, gap: 2.5, alignItems: "start" }}>
                {/* Main column */}
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {/* CLIENT: waiting for prices */}
                    {role === "client" && request.status === "open" && (
                        <Card>
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                                <LocalTaxiRoundedIcon sx={{ color: "#CA8A04" }} />
                                <Typography sx={{ fontWeight: 800, flex: 1 }}>
                                    {pending.length
                                        ? t("driverApp.offer.choose", "Choose a driver ({{count}} price(s))", { count: pending.length })
                                        : t("driverApp.offer.waiting", "Waiting for prices from taxi drivers…")}
                                </Typography>
                            </Stack>
                            {!pending.length && <LinearProgress color="warning" sx={{ borderRadius: 2, mb: 1.5 }} />}
                            {!pending.length && request.driversReached === 0 && (
                                <Alert severity="warning" sx={{ mb: 1.5 }}>
                                    {t("driverApp.offer.noDriver", "No taxi driver of {{city}} is on the app yet. Keep the request open, share the app with taxi drivers you know, or try a shared trip.", { city: request.pickup.city })}
                                </Alert>
                            )}
                            {!pending.length && request.driversReached > 0 && (
                                <Chip size="small" color="info" variant="outlined" sx={{ mb: 1 }} label={t("driverApp.offer.reached", "Sent to {{count}} taxi driver(s)", { count: request.driversReached })} />
                            )}
                            {!pending.length && (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {request.when === "now"
                                        ? t("driverApp.offer.waitingHint", "Online drivers near you received your request. Prices appear here as soon as they answer.")
                                        : t("driverApp.offer.waitingLaterHint", "The drivers of {{city}} received your booking. Prices appear here as they answer.", { city: request.pickup.city })}
                                </Typography>
                            )}
                            <Stack spacing={1.5}>
                                {(request.offers || []).map((offer) => (
                                    <OfferCard
                                        key={offer.id}
                                        offer={offer}
                                        busy={busy}
                                        unread={unreadOf(offer.driver?.id)}
                                        onChat={offer.driver ? () => setChatWith({ driverId: offer.driver.id, name: fullName(offer.driver) }) : null}
                                        onAccept={() => act(() => axiosInstance.post(`/driver/requests/${request.id}/offers/${offer.id}/accept`))}
                                        onDecline={() => act(() => axiosInstance.post(`/driver/requests/${request.id}/offers/${offer.id}/decline`))}
                                    />
                                ))}
                            </Stack>
                            {otherThreads.length > 0 && (
                                <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("driverApp.chat.otherDrivers", "Drivers who wrote to you")}</Typography>
                                    <Stack spacing={1}>
                                        {otherThreads.map((thread) => (
                                            <Paper key={thread.driverId} variant="outlined" sx={{ p: 1.25, borderRadius: 2, display: "flex", alignItems: "center", gap: 1.25 }}>
                                                <DriverAvatar person={{ firstName: thread.name, profileImage: thread.profileImage }} size={36} />
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontWeight: 700 }} noWrap>{thread.name}</Typography>
                                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">{thread.last?.text}</Typography>
                                                </Box>
                                                <ChatButton unread={thread.unread} onClick={() => setChatWith({ driverId: thread.driverId, name: thread.name })} />
                                            </Paper>
                                        ))}
                                    </Stack>
                                </Box>
                            )}
                        </Card>
                    )}

                    {/* CLIENT: no taxi / cancelled */}
                    {role === "client" && ["expired", "cancelled"].includes(request.status) && (
                        <Card>
                            <Alert severity={request.status === "expired" ? "warning" : "info"} sx={{ mb: 1.5 }}>
                                {request.status === "expired"
                                    ? t("driverApp.ride.expiredText", "No price was accepted in time. You can ask again.")
                                    : request.cancelledBy === "driver"
                                      ? t("driverApp.ride.cancelledByDriver", "The driver cancelled the ride ({{reason}}). Ask again: other drivers will answer.", { reason: reasonLabel(t, request.cancelReason) })
                                      : t("driverApp.ride.cancelledText", "This request was cancelled.")}
                            </Alert>
                            <Button variant="contained" startIcon={<ReplayRoundedIcon />} disabled={busy} onClick={() => act(async () => {
                                const { data } = await axiosInstance.post(`/driver/requests/${request.id}/repost`);
                                navigate(`/driver/rides/${data.request.id}`);
                            })}>
                                {t("driverApp.ride.askAgain", "Ask again")}
                            </Button>
                        </Card>
                    )}

                    {/* CLIENT: the chosen driver */}
                    {role === "client" && request.status === "accepted" && request.driver && (
                        <Card sx={{ borderColor: "success.light" }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <DriverAvatar person={request.driver} size={60} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800, fontSize: "1.1rem" }}>{fullName(request.driver)}</Typography>
                                    <RatingLine rating={request.driver.rating} rides={request.driver.completedRides} />
                                </Box>
                                <Typography sx={{ fontWeight: 900, fontSize: "1.4rem" }}>{money(t, request.price, lang)}</Typography>
                            </Stack>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1.5 }}>
                                {carText(t, request.driver.car) && <Chip size="small" icon={<LocalTaxiRoundedIcon />} label={carText(t, request.driver.car)} />}
                                {request.driver.taxiNumber && <Chip size="small" label={`N° ${request.driver.taxiNumber}`} sx={{ bgcolor: "#FACC15", fontWeight: 800 }} />}
                                {request.driver.plate && <Chip size="small" variant="outlined" label={t("driverApp.ride.plate", "Plate: {{plate}}", { plate: request.driver.plate })} />}
                            </Stack>
                            {request.contact && (
                                <Box sx={{ mt: 2 }}>
                                    <ContactButtons contact={request.contact} />
                                </Box>
                            )}
                            <Box sx={{ mt: 1 }}>
                                <ChatButton unread={unreadOf(request.driver.id)} onClick={() => setChatWith({ driverId: request.driver.id, name: fullName(request.driver) })} />
                            </Box>
                            {request.confirmation && (
                                <Alert severity={request.confirmation.confirmed ? "success" : "info"} icon={request.confirmation.confirmed ? <VerifiedRoundedIcon /> : undefined} sx={{ mt: 1.5 }}>
                                    {request.confirmation.confirmed
                                        ? t("driverApp.booking.confirmedText", "Your driver confirmed he will be there on {{date}}.", { date: formatDateTime(request.scheduledAt, lang) })
                                        : t("driverApp.booking.waitingText", "Booked for {{date}}. Your driver will confirm before; you both get a reminder 30 minutes before.", { date: formatDateTime(request.scheduledAt, lang) })}
                                </Alert>
                            )}
                            <Divider sx={{ my: 2 }} />
                            <RideStepper request={request} />
                            {rideGoingOn(request) && (
                                <Box sx={{ mt: 2 }}>
                                    <RideLiveMap request={request} live={live} />
                                </Box>
                            )}
                            {request.rideStatus === "cancelled" && (
                                <Alert severity="warning" sx={{ mt: 1 }} action={
                                    <Button color="inherit" onClick={() => act(async () => {
                                        const { data } = await axiosInstance.post(`/driver/requests/${request.id}/repost`);
                                        navigate(`/driver/rides/${data.request.id}`);
                                    })}>{t("driverApp.ride.askAgain", "Ask again")}</Button>
                                }>
                                    {request.cancelledBy === "driver"
                                        ? t("driverApp.ride.cancelledByDriver", "The driver cancelled the ride ({{reason}}). Ask again: other drivers will answer.", { reason: reasonLabel(t, request.cancelReason) })
                                        : t("driverApp.ride.cancelledText", "This request was cancelled.")}
                                </Alert>
                            )}
                            {finished && !request.rated && (
                                <Button variant="contained" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>
                                    {t("driverApp.rate.driver", "Rate your driver")}
                                </Button>
                            )}
                            {finished && request.rated && <Alert severity="success" sx={{ mt: 2 }}>{t("driverApp.rate.thanks", "Thank you for your rating!")}</Alert>}
                        </Card>
                    )}

                    {/* DRIVER: send a price */}
                    {role === "driver" && (
                        <Card>
                            {request.client && (
                                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2 }}>
                                    <DriverAvatar person={request.client} size={44} />
                                    <Box>
                                        <Typography sx={{ fontWeight: 800 }}>{request.client.name}</Typography>
                                        <RatingLine rating={request.client.rating} />
                                    </Box>
                                    {request.distanceFromMe != null && (
                                        <Chip sx={{ marginInlineStart: "auto" }} label={t("driverApp.ride.fromYou", "{{km}} km from you", { km: request.distanceFromMe })} />
                                    )}
                                </Stack>
                            )}
                            {request.status === "open" ? (
                                <Stack spacing={2.5}>
                                    <OfferForm request={request} onSaved={load} />
                                    <Divider />
                                    <Box>
                                        <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("driverApp.chat.withClient", "Talk with the client")}</Typography>
                                        <RideChat requestId={request.id} height={240} />
                                    </Box>
                                </Stack>
                            ) : (
                                <Alert severity="info">
                                    {request.status === "accepted"
                                        ? t("driverApp.offer.otherChosen", "The client chose another driver.")
                                        : t("driverApp.offer.closed", "This request is closed.")}
                                </Alert>
                            )}
                        </Card>
                    )}

                    {/* CHOSEN DRIVER: the ride */}
                    {role === "chosen" && (
                        <Card sx={{ borderColor: "success.light" }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <DriverAvatar person={request.client} size={52} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800 }}>{request.client?.name}</Typography>
                                    <RatingLine rating={request.client?.rating} />
                                </Box>
                                <Typography sx={{ fontWeight: 900, fontSize: "1.4rem" }}>{money(t, request.price, lang)}</Typography>
                            </Stack>
                            {request.contact && (
                                <Box sx={{ mt: 2 }}>
                                    <ContactButtons contact={request.contact} />
                                </Box>
                            )}
                            {request.confirmation && (
                                <Box sx={{ mt: 2 }}>
                                    {request.confirmation.confirmed ? (
                                        <Alert severity="success" icon={<VerifiedRoundedIcon />}>
                                            {t("driverApp.booking.youConfirmed", "You confirmed this booking. Be there on {{date}}.", { date: formatDateTime(request.scheduledAt, lang) })}
                                        </Alert>
                                    ) : (
                                        <Alert severity="warning">
                                            {t("driverApp.booking.confirmAsk", "Booked for {{date}}: confirm to your client that you will be there.", { date: formatDateTime(request.scheduledAt, lang) })}
                                            {request.confirmation.canConfirm && (
                                                <Box sx={{ mt: 1 }}>
                                                    <Button size="small" color="success" variant="contained" startIcon={<VerifiedRoundedIcon />} disabled={busy} onClick={() => act(() => axiosInstance.post(`/driver/requests/${request.id}/confirm`))}>
                                                        {t("driverApp.booking.confirm", "I will be there")}
                                                    </Button>
                                                </Box>
                                            )}
                                        </Alert>
                                    )}
                                </Box>
                            )}
                            <Divider sx={{ my: 2 }} />
                            <RideStepper request={request} />
                            <SharingChip sharing={sharing} />
                            {NEXT_STEP[request.rideStatus] && (
                                <Button
                                    fullWidth
                                    size="large"
                                    variant="contained"
                                    color={NEXT_STEP[request.rideStatus] === "completed" ? "success" : "primary"}
                                    sx={{ mt: 2, fontWeight: 800 }}
                                    disabled={busy}
                                    onClick={() => act(() => axiosInstance.patch(`/driver/requests/${request.id}/status`, { status: NEXT_STEP[request.rideStatus] }))}
                                >
                                    {parcel
                                        ? t(`driverApp.parcelNext.${NEXT_STEP[request.rideStatus]}`, stepLabel(t, NEXT_STEP[request.rideStatus], "parcel"))
                                        : t(`driverApp.next.${NEXT_STEP[request.rideStatus]}`, stepLabel(t, NEXT_STEP[request.rideStatus]))}
                                </Button>
                            )}
                            {request.rideStatus === "cancelled" && (
                                <Alert severity="warning" sx={{ mt: 1 }}>
                                    {request.cancelledBy === "client" ? t("driverApp.ride.cancelledByClient", "The client cancelled the ride.") : t("driverApp.ride.cancelledYou", "You cancelled this ride.")}
                                </Alert>
                            )}
                            {finished && !request.rated && (
                                <Button variant="outlined" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>
                                    {t("driverApp.rate.client", "Rate the client")}
                                </Button>
                            )}
                            {request.rideStatus !== "cancelled" && (
                                <Box sx={{ mt: 2.5 }}>
                                    <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("driverApp.chat.withClient", "Talk with the client")}</Typography>
                                    <RideChat requestId={request.id} height={220} />
                                </Box>
                            )}
                        </Card>
                    )}
                </Stack>

                {/* Side column: the ride */}
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Card>
                        <RideSummary request={request} showMapLinks={role === "chosen"} />
                        {/* Where the client waits (the client's live map already shows it during the ride). */}
                        {!(role === "client" && rideGoingOn(request)) && (
                            <Box sx={{ mt: 2 }}>
                                <PlacesMap
                                    places={[
                                        { ...request.pickup, color: "#16A34A", label: parcel ? t("driverApp.parcel.collectAt", "Collect the parcel at") : t("driverApp.ride.from", "Pickup"), pin: true },
                                        { ...request.destination, color: "#DC2626", label: parcel ? t("driverApp.parcel.deliverTo", "Deliver to") : t("driverApp.ride.to", "Destination") },
                                    ]}
                                />
                            </Box>
                        )}
                    </Card>
                    {role === "client" && request.driver && (
                        <ReportButton role="driver" userId={request.driver.userId} name={[request.driver.firstName, request.driver.lastName].filter(Boolean).join(" ")} rideId={request.id} />
                    )}
                    {(role === "chosen" || role === "driver") && request.client?.id && (
                        <ReportButton role="client" userId={request.client.id} name={request.client.name} rideId={request.id} />
                    )}
                    {canCancel && (role === "client" || role === "chosen") && (
                        <Button color="error" variant="outlined" onClick={() => setCancelOpen(true)} disabled={busy}>
                            {request.status === "open" ? t("driverApp.ride.cancelRequest", "Cancel my request") : t("driverApp.ride.cancelRide", "Cancel the ride")}
                        </Button>
                    )}
                </Stack>
            </Box>

            <CancelDialog
                open={cancelOpen}
                busy={busy}
                reasons={role === "chosen" ? CANCEL_REASONS_DRIVER : request.status === "open" ? [] : CANCEL_REASONS_CLIENT}
                title={request.status === "open" ? t("driverApp.cancel.requestTitle", "Cancel your request?") : t("driverApp.cancel.rideTitle", "Cancel the ride?")}
                text={request.status === "open" ? t("driverApp.cancel.requestText", "The drivers who sent a price will be told.") : t("driverApp.cancel.rideText", "Tell us why (the other person is told).")}
                onClose={() => setCancelOpen(false)}
                onConfirm={(reason) => {
                    setCancelOpen(false);
                    act(() => axiosInstance.post(`/driver/requests/${request.id}/cancel`, { reason: request.status === "open" ? "changedMind" : reason }));
                }}
            />
            <RideChatDialog
                open={Boolean(chatWith)}
                requestId={request.id}
                driverId={chatWith?.driverId}
                name={chatWith?.name || ""}
                onRead={reloadThreads}
                onClose={() => setChatWith(null)}
            />
            <RateDialog
                open={rateOpen}
                url={`/driver/requests/${request.id}/review`}
                title={role === "client" ? t("driverApp.rate.driver", "Rate your driver") : t("driverApp.rate.client", "Rate the client")}
                onClose={() => setRateOpen(false)}
                onDone={() => {
                    setRateOpen(false);
                    load();
                }}
            />
        </Box>
    );
}
