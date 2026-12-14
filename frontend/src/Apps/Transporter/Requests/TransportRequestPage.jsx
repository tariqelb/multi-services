// src/Apps/Transporter/Requests/TransportRequestPage.jsx
//
// /transporter/requests/:id — one transport request, for:
//   - the client: the prices received (accept / decline / write), then the
//     chosen transporter (phone, plate), the steps of the job, the rating;
//   - a transporter: the request, his price (send / change / withdraw), the
//     chat with the client;
//   - the chosen transporter: the client's phone, the next step, the chat.
// Live: "transporter:update" events refresh the page.

import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Badge from "@mui/material/Badge";
import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Divider,
    InputAdornment,
    Paper,
    Stack,
    Step,
    StepLabel,
    Stepper,
    TextField,
    Typography,
} from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import EventRoundedIcon from "@mui/icons-material/EventRounded";

import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PlacesMap from "../../../Components/Places/PlacesMap";
import TransporterAvatar from "../Components/TransporterAvatar";
import RatingLine from "../Components/RatingLine";
import ContactButtons from "../Components/ContactButtons";
import RequestSummary from "../Components/RequestSummary";
import RateDialog from "../Components/RateDialog";
import CancelDialog from "../Components/CancelDialog";
import TransportChat, { TransportChatDialog } from "../Components/TransportChat";
import useTransportThreads from "../Components/useTransportThreads";
import useTransporterLive from "../useTransporterLive";
import MatchingTrips from "../Trips/MatchingTrips";
import { CANCEL_REASONS, JOB_NEXT, JOB_STEPS, formatDateTime, fullName, kg, langOf, money, nextLabel, requestStatusLabel, stepLabel, toneOf, vehicleLabel } from "../transporterFormat";
import useKeepAwake from "../../../native/useKeepAwake";

const localInput = (date) => {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function ChatButton({ unread = 0, onClick }) {
    const { t } = useTranslation();
    return (
        <Button color="inherit" onClick={onClick} startIcon={<Badge color="error" badgeContent={unread} max={9}><ChatBubbleOutlineRoundedIcon /></Badge>}>
            {t("transporterApp.chat.write", "Messages")}
        </Button>
    );
}

function OfferCard({ offer, onAccept, onDecline, onChat, unread = 0, busy }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const transporter = offer.transporter;
    const declined = offer.status === "declined";
    return (
        <Card variant="outlined" sx={{ p: 2, borderRadius: 3, opacity: declined ? 0.6 : 1 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between" }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0, cursor: "pointer" }} onClick={() => navigate(`/transporter/${transporter.id}`)}>
                    <TransporterAvatar person={transporter} size={48} online={transporter.available} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(transporter)}</Typography>
                        <RatingLine rating={transporter.rating} rides={transporter.completedJobs} />
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {vehicleLabel(t, transporter.vehicle?.type)} · {kg(t, transporter.vehicle?.capacityKg, lang)}
                        </Typography>
                    </Box>
                </Stack>
                <Box sx={{ textAlign: { sm: "end" }, flexShrink: 0 }}>
                    <Typography sx={{ fontWeight: 900, fontSize: "1.4rem", color: "tintText.0E7490" }}>{money(t, offer.price, lang)}</Typography>
                    {declined && <Chip size="small" label={t("transporterApp.offer.declined", "Declined")} />}
                </Box>
            </Stack>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1.25 }}>
                {offer.availableAt && <Chip size="small" variant="outlined" icon={<EventRoundedIcon />} label={formatDateTime(offer.availableAt, lang)} />}
                {offer.helpers > 0 && <Chip size="small" variant="outlined" icon={<GroupsRoundedIcon />} label={t("transporterApp.card.helpers", "{{count}} helpers", { count: offer.helpers })} />}
            </Stack>
            {offer.message && <Typography variant="body2" sx={{ mt: 1, overflowWrap: "anywhere" }}>“{offer.message}”</Typography>}
            {offer.status === "pending" && onAccept && (
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    <ChatButton unread={unread} onClick={onChat} />
                    <Button color="inherit" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={onDecline}>{t("transporterApp.offer.decline", "Decline")}</Button>
                    <Button variant="contained" startIcon={<CheckRoundedIcon />} disabled={busy} onClick={onAccept}>{t("transporterApp.offer.accept", "Accept this price")}</Button>
                </Stack>
            )}
        </Card>
    );
}

function OfferForm({ request, onSaved }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = request.myOffer;
    const [price, setPrice] = useState(mine?.price ?? "");
    const [helpers, setHelpers] = useState(mine?.helpers ?? request.helpersNeeded ?? 0);
    const [availableAt, setAvailableAt] = useState(() =>
        mine?.availableAt ? localInput(new Date(mine.availableAt)) : request.when === "scheduled" && request.scheduledAt ? localInput(new Date(request.scheduledAt)) : localInput(new Date(Date.now() + 3600000))
    );
    const [message, setMessage] = useState(mine?.message || "");
    const [errors, setErrors] = useState({});
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const send = async () => {
        try {
            setBusy(true);
            setErrors({});
            setError("");
            await axiosInstance.put(`/transporter/requests/${request.id}/offer`, { price, helpers, availableAt: availableAt ? new Date(availableAt).toISOString() : null, message });
            onSaved();
        } catch (requestError) {
            setErrors(requestError.response?.data?.errors || {});
            setError(requestError.response?.data?.message || t("transporterApp.offer.failed", "Unable to send your price."));
        } finally {
            setBusy(false);
        }
    };
    const withdraw = async () => {
        try {
            setBusy(true);
            await axiosInstance.delete(`/transporter/requests/${request.id}/offer`);
            onSaved();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.offer.failed", "Unable to send your price."));
        } finally {
            setBusy(false);
        }
    };

    if (mine?.status === "declined") return <Alert severity="info">{t("transporterApp.offer.wasDeclined", "The client declined your price.")}</Alert>;
    return (
        <Stack spacing={2}>
            {mine?.status === "pending" && (
                <Alert severity="success">{t("transporterApp.offer.sent", "Your price was sent: {{price}}. You can change it until the client chooses.", { price: money(t, mine.price, lang) })}</Alert>
            )}
            {request.budget ? <Alert severity="info">{t("transporterApp.offer.budget", "The client's budget: {{price}}.", { price: money(t, request.budget, lang) })}</Alert> : null}
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <TextField
                    type="number"
                    required
                    label={t("transporterApp.offer.price", "My price")}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    InputProps={{ endAdornment: <InputAdornment position="end">{t("transporterApp.currency", "MAD")}</InputAdornment> }}
                    error={Boolean(errors.price)}
                    helperText={errors.price}
                />
                <TextField
                    type="datetime-local"
                    label={t("transporterApp.offer.availableAt", "I can come on")}
                    value={availableAt}
                    onChange={(event) => setAvailableAt(event.target.value)}
                    InputLabelProps={{ shrink: true }}
                    error={Boolean(errors.availableAt)}
                    helperText={errors.availableAt}
                />
                <TextField
                    type="number"
                    label={t("transporterApp.offer.helpers", "Helpers included")}
                    value={helpers}
                    onChange={(event) => setHelpers(event.target.value)}
                    inputProps={{ min: 0, max: 10 }}
                    error={Boolean(errors.helpers)}
                    helperText={errors.helpers}
                />
                <TextField
                    label={t("transporterApp.offer.message", "Message (optional)")}
                    placeholder={t("transporterApp.offer.messageHint", "e.g. Blankets and straps included")}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    inputProps={{ maxLength: 300 }}
                />
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                {mine?.status === "pending" && (
                    <Button color="inherit" disabled={busy} onClick={withdraw}>{t("transporterApp.offer.withdraw", "Withdraw my price")}</Button>
                )}
                <Button variant="contained" disabled={busy} onClick={send}>
                    {mine?.status === "pending" ? t("transporterApp.offer.update", "Change my price") : t("transporterApp.offer.send", "Send my price")}
                </Button>
            </Stack>
        </Stack>
    );
}

function JobStepper({ request }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const index = JOB_STEPS.indexOf(request.jobStatus);
    return (
        <Stepper activeStep={index} alternativeLabel sx={{ "& .MuiStepLabel-label": { fontSize: { xs: "0.7rem", sm: "0.8rem" } } }}>
            {JOB_STEPS.map((step) => (
                <Step key={step} completed={JOB_STEPS.indexOf(step) <= index}>
                    <StepLabel optional={request.statusTimes?.[step] ? <Typography variant="caption">{formatDateTime(request.statusTimes[step], lang)}</Typography> : null}>{stepLabel(t, step)}</StepLabel>
                </Step>
            ))}
        </Stepper>
    );
}

export default function TransportRequestPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const location = useLocation();
    const [request, setRequest] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [rateOpen, setRateOpen] = useState(false);
    const [chatWith, setChatWith] = useState(null);
    const reached = location.state?.reached;

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/transporter/requests/${id}`);
            setRequest(data.request);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.details.requestNotFound", "Request not found."));
        }
    }, [id, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useTransporterLive((payload) => payload.type !== "chat:message" && load(), { match: (payload) => payload.requestId === id, pollMs: 45000 });
    const isClient = request?.role === "client";
    const { threads, reload: reloadThreads } = useTransportThreads(id, Boolean(isClient));
    const unreadOf = (transporterId) => threads.find((thread) => thread.transporterId === transporterId)?.unread || 0;

    const act = async (call) => {
        try {
            setBusy(true);
            setError("");
            await call();
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.me.actionFailed", "Something went wrong, try again."));
        } finally {
            setBusy(false);
        }
    };

    // The chosen one, during the job: the screen stays on.
    useKeepAwake(Boolean(request?.role === "chosen" && request.status === "accepted" && !["delivered", "cancelled"].includes(request.jobStatus)));

    if (!request && error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!request) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress /></Box>;

    const role = request.role;
    const color = toneOf(request);
    const delivered = request.jobStatus === "delivered";
    const jobOn = request.status === "accepted" && !["delivered", "cancelled"].includes(request.jobStatus);
    const canCancel = request.status === "open" ? role === "client" : jobOn && ["accepted", "onTheWay"].includes(request.jobStatus) && (role === "client" || role === "chosen");
    const offerTransporters = new Set((request.offers || []).map((offer) => offer.transporter?.id));
    const otherThreads = threads.filter((thread) => !offerTransporters.has(thread.transporterId) && thread.transporterId !== request.transporter?.id);
    const next = JOB_NEXT[request.jobStatus];
    const hasMap = [request.pickup, request.destination].some((place) => place?.lat != null);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(role === "client" ? "/transporter/my-requests" : role === "chosen" ? "/transporter/jobs" : "/transporter/board")} sx={{ mb: 1.5 }}>
                {role === "client" ? t("transporterApp.nav.myRequests", "My transport requests") : role === "chosen" ? t("transporterApp.nav.jobs", "My jobs") : t("transporterApp.nav.board", "Requests for me")}
            </Button>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {reached !== undefined && role === "client" && request.status === "open" && (
                <Alert severity={reached ? "success" : "warning"} sx={{ mb: 2 }}>
                    {reached
                        ? t("transporterApp.details.reached", "Your request was sent to {{count}} transporters. Their prices appear here.", { count: reached })
                        : t("transporterApp.details.reachedNone", "No transporter matches your request yet. It stays open: new transporters can still see it.")}
                </Alert>
            )}

            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.2fr) minmax(0,1fr)" }, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", borderTop: `4px solid ${color}` }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", mb: 2, gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="h6" sx={{ fontWeight: 800 }}>
                                {role === "client" ? t("transporterApp.details.titleClient", "My transport") : t("transporterApp.details.titleTransporter", "Transport request")}
                            </Typography>
                            <Chip label={requestStatusLabel(t, request)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                        </Stack>
                        <RequestSummary request={request} />
                        {request.client && role !== "client" && (
                            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mt: 2 }}>
                                <TransporterAvatar person={request.client} size={36} />
                                <Box>
                                    <Typography sx={{ fontWeight: 700 }}>{request.client.name}</Typography>
                                    <RatingLine rating={request.client.rating} />
                                </Box>
                            </Stack>
                        )}
                        {request.status === "open" && (
                            <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
                                {t("transporterApp.details.openUntil", "Open for prices until {{date}}.", { date: formatDateTime(request.expiresAt, lang) })}
                            </Typography>
                        )}
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 2 }}>
                            {request.tripId && (
                                <Button variant="outlined" startIcon={<SwapHorizRoundedIcon />} onClick={() => navigate(`/transporter/trips/${request.tripId}`)}>
                                    {t("transporterApp.trips.fromTrip", "Booked on a return trip: see the trip")}
                                </Button>
                            )}
                            {canCancel && <Button color="error" variant="outlined" disabled={busy} onClick={() => setCancelOpen(true)}>{t("transporterApp.details.cancel", "Cancel the transport")}</Button>}
                            {role === "client" && ["expired", "cancelled"].includes(request.status) && (
                                <Button variant="contained" startIcon={<ReplayRoundedIcon />} disabled={busy} onClick={() => act(async () => {
                                    const { data } = await axiosInstance.post(`/transporter/requests/${request.id}/repost`);
                                    navigate(`/transporter/requests/${data.requestId}`, { state: { reached: data.reached } });
                                })}>
                                    {t("transporterApp.details.repost", "Post it again")}
                                </Button>
                            )}
                        </Stack>
                    </Paper>
                    {role === "client" && request.status === "open" && request.kind === "intercity" && (
                        <MatchingTrips from={request.pickup?.city} to={request.destination?.city} date={request.when === "scheduled" ? request.scheduledAt : null} />
                    )}
                    {hasMap && (
                        <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                            <PlacesMap
                                height={260}
                                places={[
                                    { ...request.pickup, color: "#16A34A", label: t("transporterApp.request.from", "From") },
                                    { ...request.destination, color: "#DC2626", label: t("transporterApp.request.to", "To") },
                                ]}
                            />
                        </Paper>
                    )}
                </Stack>

                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {/* CLIENT: the prices */}
                    {role === "client" && request.status === "open" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("transporterApp.details.offers", "Prices received ({{count}})", { count: (request.offers || []).filter((offer) => offer.status === "pending").length })}</Typography>
                            <Stack spacing={1.5}>
                                {(request.offers || []).map((offer) => (
                                    <OfferCard
                                        key={offer.id}
                                        offer={offer}
                                        busy={busy}
                                        unread={unreadOf(offer.transporter?.id)}
                                        onChat={() => setChatWith({ transporterId: offer.transporter.id, name: fullName(offer.transporter) })}
                                        onAccept={() => act(() => axiosInstance.post(`/transporter/requests/${request.id}/offers/${offer.id}/accept`))}
                                        onDecline={() => act(() => axiosInstance.post(`/transporter/requests/${request.id}/offers/${offer.id}/decline`))}
                                    />
                                ))}
                                {!(request.offers || []).length && (
                                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 3, color: "text.secondary" }}>
                                        <CircularProgress size={26} />
                                        <Typography>{t("transporterApp.details.waiting", "Waiting for the transporters' prices… You will be told at once.")}</Typography>
                                    </Stack>
                                )}
                            </Stack>
                            {otherThreads.length > 0 && (
                                <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("transporterApp.chat.otherTransporters", "Transporters who wrote to you")}</Typography>
                                    <Stack spacing={1}>
                                        {otherThreads.map((thread) => (
                                            <Paper key={thread.transporterId} variant="outlined" sx={{ p: 1.25, borderRadius: 2, display: "flex", alignItems: "center", gap: 1.25 }}>
                                                <TransporterAvatar person={{ firstName: thread.name, profileImage: thread.profileImage }} size={36} />
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontWeight: 700 }} noWrap>{thread.name}</Typography>
                                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">{thread.last?.text}</Typography>
                                                </Box>
                                                <ChatButton unread={thread.unread} onClick={() => setChatWith({ transporterId: thread.transporterId, name: thread.name })} />
                                            </Paper>
                                        ))}
                                    </Stack>
                                </Box>
                            )}
                        </Paper>
                    )}

                    {/* CLIENT: the chosen transporter */}
                    {role === "client" && request.transporter && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("transporterApp.details.yourTransporter", "Your transporter")}</Typography>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => navigate(`/transporter/${request.transporter.id}`)}>
                                <TransporterAvatar person={request.transporter} size={56} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800 }}>{fullName(request.transporter)}</Typography>
                                    <RatingLine rating={request.transporter.rating} rides={request.transporter.completedJobs} />
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {vehicleLabel(t, request.transporter.vehicle?.type)}
                                        {request.transporter.plate ? ` · ${request.transporter.plate}` : ""}
                                    </Typography>
                                </Box>
                            </Stack>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mt: 1.5 }}>
                                {request.price ? <Chip color="info" label={money(t, request.price, lang)} sx={{ fontWeight: 800 }} /> : null}
                                {request.scheduledAt && <Chip variant="outlined" icon={<EventRoundedIcon />} label={formatDateTime(request.scheduledAt, lang)} />}
                            </Stack>
                            {request.contact && <Box sx={{ mt: 2 }}><ContactButtons contact={request.contact} /></Box>}
                            <Box sx={{ mt: 1 }}>
                                <ChatButton unread={unreadOf(request.transporter.id)} onClick={() => setChatWith({ transporterId: request.transporter.id, name: fullName(request.transporter) })} />
                            </Box>
                            {request.jobStatus !== "cancelled" && (
                                <>
                                    <Divider sx={{ my: 2 }} />
                                    <JobStepper request={request} />
                                </>
                            )}
                            {delivered && !request.rated && (
                                <Button variant="contained" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>{t("transporterApp.rate.transporter", "Rate the transporter")}</Button>
                            )}
                        </Paper>
                    )}

                    {/* TRANSPORTER: my price + chat */}
                    {role === "transporter" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            {request.status === "open" ? (
                                <Stack spacing={2.5}>
                                    <Typography sx={{ fontWeight: 800 }}>{t("transporterApp.offer.title", "Send your price")}</Typography>
                                    <OfferForm key={request.myOffer?.updatedAt || "new"} request={request} onSaved={load} />
                                    <Divider />
                                    <Box>
                                        <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("transporterApp.chat.withClient", "Talk with the client")}</Typography>
                                        <TransportChat requestId={request.id} height={240} />
                                    </Box>
                                </Stack>
                            ) : (
                                <Alert severity="info">{t("transporterApp.offer.closed", "This request is closed: the client chose another transporter, or it ended.")}</Alert>
                            )}
                        </Paper>
                    )}

                    {/* CHOSEN TRANSPORTER: the client, the next step, the chat */}
                    {role === "chosen" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("transporterApp.details.yourJob", "Your job")}</Typography>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mb: 1.5 }}>
                                {request.price ? <Chip color="info" label={money(t, request.price, lang)} sx={{ fontWeight: 800 }} /> : null}
                                {request.scheduledAt && <Chip variant="outlined" icon={<EventRoundedIcon />} label={formatDateTime(request.scheduledAt, lang)} />}
                                {request.weightKg ? <Chip variant="outlined" icon={<ScaleRoundedIcon />} label={kg(t, request.weightKg, lang)} /> : null}
                            </Stack>
                            {request.contact && <ContactButtons contact={request.contact} />}
                            {request.jobStatus !== "cancelled" && (
                                <>
                                    <Divider sx={{ my: 2 }} />
                                    <JobStepper request={request} />
                                </>
                            )}
                            {jobOn && next && (
                                <Button fullWidth size="large" variant="contained" endIcon={<ArrowForwardRoundedIcon />} disabled={busy} sx={{ mt: 2 }} onClick={() => act(() => axiosInstance.patch(`/transporter/requests/${request.id}/status`, { status: next }))}>
                                    {nextLabel(t, next)}
                                </Button>
                            )}
                            {delivered && !request.rated && (
                                <Button variant="outlined" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>{t("transporterApp.rate.client", "Rate the client")}</Button>
                            )}
                            {request.jobStatus !== "cancelled" && (
                                <Box sx={{ mt: 2.5 }}>
                                    <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("transporterApp.chat.withClient", "Talk with the client")}</Typography>
                                    <TransportChat requestId={request.id} height={220} />
                                </Box>
                            )}
                        </Paper>
                    )}

                    {request.status === "cancelled" && (
                        <Alert severity="warning" icon={<LocalShippingRoundedIcon />}>
                            {request.cancelledBy === "client"
                                ? t("transporterApp.details.cancelledByClient", "Cancelled by the client.")
                                : request.cancelledBy === "transporter"
                                  ? t("transporterApp.details.cancelledByTransporter", "Cancelled by the transporter.")
                                  : t("transporterApp.details.cancelled", "This transport was cancelled.")}
                        </Alert>
                    )}
                </Stack>
            </Box>

            <CancelDialog
                open={cancelOpen}
                busy={busy}
                reasons={CANCEL_REASONS.filter((reason) => (role === "client" ? !["clientAbsent", "vehicleProblem"].includes(reason) : ["vehicleProblem", "clientAbsent", "dateChanged", "other"].includes(reason)))}
                title={t("transporterApp.cancel.title", "Cancel this transport?")}
                onClose={() => setCancelOpen(false)}
                onConfirm={(reason) =>
                    act(async () => {
                        await axiosInstance.post(`/transporter/requests/${request.id}/cancel`, { reason });
                        setCancelOpen(false);
                    })
                }
            />
            <RateDialog
                open={rateOpen}
                url={`/transporter/requests/${request.id}/review`}
                title={role === "client" ? t("transporterApp.rate.transporter", "Rate the transporter") : t("transporterApp.rate.client", "Rate the client")}
                onClose={() => setRateOpen(false)}
                onDone={() => {
                    setRateOpen(false);
                    load();
                }}
            />
            <TransportChatDialog open={Boolean(chatWith)} requestId={request.id} transporterId={chatWith?.transporterId} name={chatWith?.name || ""} onRead={reloadThreads} onClose={() => setChatWith(null)} />
        </Box>
    );
}
