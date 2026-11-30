// src/Apps/Driver/Rides/RideDetailsPage.jsx
//
// /driver/rides/:id — one ride request, seen by
//   the client          waiting for prices (live), accept / decline, then the ride
//   a driver            sends or changes his price
//   the chosen driver   client's phone, steps (on my way, arrived, started, finished)
// Live: the page refreshes on "driver:update" events, and every 15 s while active.

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Divider,
    LinearProgress,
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

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import CancelDialog from "../Components/CancelDialog";
import ContactButtons from "../Components/ContactButtons";
import DriverAvatar from "../Components/DriverAvatar";
import RateDialog from "../Components/RateDialog";
import RatingLine from "../Components/RatingLine";
import RideSummary from "../Components/RideSummary";
import useDriverLive from "../useDriverLive";
import {
    CANCEL_REASONS_CLIENT,
    CANCEL_REASONS_DRIVER,
    NEXT_STEP,
    RIDE_STEPS,
    carText,
    formatDateTime,
    fullName,
    langOf,
    mmss,
    money,
    reasonLabel,
    requestStatusLabel,
    stepLabel,
    toneOf,
    useCountdown,
} from "../driverFormat";

const TONE_COLORS = { info: "#2563EB", success: "#16A34A", warning: "#D97706", error: "#DC2626", default: "#64748B" };
const isLive = (request) => request && (request.status === "open" || (request.status === "accepted" && !["completed", "cancelled"].includes(request.rideStatus)));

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
                    <StepLabel>{stepLabel(t, step)}</StepLabel>
                </Step>
            ))}
        </Stepper>
    );
}

function OfferCard({ offer, onAccept, onDecline, busy }) {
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
                    <Typography sx={{ fontWeight: 900, fontSize: "1.5rem", color: "#0F172A" }}>{money(t, offer.price, lang)}</Typography>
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
                <Stack direction="row" spacing={1} sx={{ mt: 1.5, justifyContent: "flex-end" }}>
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
    const [price, setPrice] = useState(mine?.price ? String(mine.price) : "");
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

    useDriverLive(load, { match: (payload) => payload.requestId === id, pollMs: isLive(request) ? 15000 : 0, enabled: Boolean(request) });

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

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />} onClick={() => navigate(backPath)} sx={{ mb: 1.5 }}>
                {role === "client" ? t("driverApp.nav.myRides", "My rides") : t("driverApp.nav.requests", "Ride requests")}
            </Button>

            {/* Header: status */}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", mb: 2 }}>
                <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                        {role === "client" ? t("driverApp.ride.titleClient", "Your taxi request") : t("driverApp.ride.titleDriver", "Ride request")}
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
                                        onAccept={() => act(() => axiosInstance.post(`/driver/requests/${request.id}/offers/${offer.id}/accept`))}
                                        onDecline={() => act(() => axiosInstance.post(`/driver/requests/${request.id}/offers/${offer.id}/decline`))}
                                    />
                                ))}
                            </Stack>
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
                            <Divider sx={{ my: 2 }} />
                            <RideStepper request={request} />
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
                                <OfferForm request={request} onSaved={load} />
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
                            <Divider sx={{ my: 2 }} />
                            <RideStepper request={request} />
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
                                    {t(`driverApp.next.${NEXT_STEP[request.rideStatus]}`, stepLabel(t, NEXT_STEP[request.rideStatus]))}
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
                        </Card>
                    )}
                </Stack>

                {/* Side column: the ride */}
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Card>
                        <RideSummary request={request} showMapLinks={role === "chosen"} />
                    </Card>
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
