// src/Apps/Delivery/Requests/DeliveryRequestPage.jsx
//
// /delivery-man/requests/:id — one delivery, for:
//   - the client: the prices received (accept / decline / write), then the
//     chosen delivery man (phone), the delivery code to give to the
//     recipient, the steps, the photos, "I received it", the rating;
//   - a delivery man: the request, his price (send / change / withdraw), the
//     chat with the client;
//   - the chosen delivery man: the client's phone, the next step (the code
//     at delivery), photos at pickup and delivery, the chat.
// Live: "courier:update" events refresh the page.

import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Badge from "@mui/material/Badge";
import {
    Alert,
    Box,
    Button,
    Card,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    InputAdornment,
    Link,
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
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import EventRoundedIcon from "@mui/icons-material/EventRounded";
import PhotoCameraOutlinedIcon from "@mui/icons-material/PhotoCameraOutlined";
import PasswordRoundedIcon from "@mui/icons-material/PasswordRounded";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PlacesMap from "../../../Components/Places/PlacesMap";
import CourierAvatar from "../Components/CourierAvatar";
import RatingLine from "../Components/RatingLine";
import ContactButtons from "../Components/ContactButtons";
import RequestSummary from "../Components/RequestSummary";
import RateDialog from "../Components/RateDialog";
import CancelDialog from "../Components/CancelDialog";
import DeliveryChat, { DeliveryChatDialog } from "../Components/DeliveryChat";
import useDeliveryThreads from "../Components/useDeliveryThreads";
import useCourierLive from "../useCourierLive";
import getImageUrl from "../../../utils/getImageUrl";
import { CANCEL_REASONS, JOB_NEXT, JOB_STEPS, formatDateTime, fullName, kg, langOf, money, nextLabel, requestStatusLabel, stepLabel, suggestionText, toneOf, vehicleLabel } from "../courierFormat";
import useKeepAwake from "../../../native/useKeepAwake";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";

const localInput = (date) => {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function ChatButton({ unread = 0, onClick }) {
    const { t } = useTranslation();
    return (
        <Button color="inherit" onClick={onClick} startIcon={<Badge color="error" badgeContent={unread} max={9}><ChatBubbleOutlineRoundedIcon /></Badge>}>
            {t("deliveryApp.chat.write", "Messages")}
        </Button>
    );
}

function OfferCard({ offer, onAccept, onDecline, onChat, unread = 0, busy }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const courier = offer.courier;
    const declined = offer.status === "declined";
    return (
        <Card variant="outlined" sx={{ p: 2, borderRadius: 3, opacity: declined ? 0.6 : 1 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between" }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0, cursor: "pointer" }} onClick={() => navigate(`/delivery-man/${courier.id}`)}>
                    <CourierAvatar person={courier} size={48} online={courier.available} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(courier)}</Typography>
                        <RatingLine rating={courier.rating} rides={courier.completedJobs} />
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {vehicleLabel(t, courier.vehicle?.type)} · {kg(t, courier.vehicle?.capacityKg, lang)}
                        </Typography>
                    </Box>
                </Stack>
                <Box sx={{ textAlign: { sm: "end" }, flexShrink: 0 }}>
                    <Typography sx={{ fontWeight: 900, fontSize: "1.4rem", color: "tintText.0E7490" }}>{money(t, offer.price, lang)}</Typography>
                    {declined && <Chip size="small" label={t("deliveryApp.offer.declined", "Declined")} />}
                </Box>
            </Stack>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 1.25 }}>
                {offer.availableAt && <Chip size="small" variant="outlined" icon={<EventRoundedIcon />} label={formatDateTime(offer.availableAt, lang)} />}
            </Stack>
            {offer.message && <Typography variant="body2" sx={{ mt: 1, overflowWrap: "anywhere" }}>“{offer.message}”</Typography>}
            {offer.status === "pending" && onAccept && (
                <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    <ChatButton unread={unread} onClick={onChat} />
                    <Button color="inherit" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={onDecline}>{t("deliveryApp.offer.decline", "Decline")}</Button>
                    <Button variant="contained" startIcon={<CheckRoundedIcon />} disabled={busy} onClick={onAccept}>{t("deliveryApp.offer.accept", "Accept this price")}</Button>
                </Stack>
            )}
        </Card>
    );
}

function OfferForm({ request, onSaved }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = request.myOffer;
    // My prices give a suggested price: it pre-fills my price, I can change it.
    const suggestion = request.suggestedPrice || null;
    const [price, setPrice] = useState(mine?.price ?? (suggestion ? String(suggestion.amount) : ""));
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
            await axiosInstance.put(`/courier/requests/${request.id}/offer`, { price, availableAt: availableAt ? new Date(availableAt).toISOString() : null, message });
            onSaved();
        } catch (requestError) {
            setErrors(requestError.response?.data?.errors || {});
            setError(requestError.response?.data?.message || t("deliveryApp.offer.failed", "Unable to send your price."));
        } finally {
            setBusy(false);
        }
    };
    const withdraw = async () => {
        try {
            setBusy(true);
            await axiosInstance.delete(`/courier/requests/${request.id}/offer`);
            onSaved();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryApp.offer.failed", "Unable to send your price."));
        } finally {
            setBusy(false);
        }
    };

    if (mine?.status === "declined") return <Alert severity="info">{t("deliveryApp.offer.wasDeclined", "The client declined your price.")}</Alert>;
    return (
        <Stack spacing={2}>
            {mine?.status === "pending" && (
                <Alert severity="success">{t("deliveryApp.offer.sent", "Your price was sent: {{price}}. You can change it until the client chooses.", { price: money(t, mine.price, lang) })}</Alert>
            )}
            {request.budget ? <Alert severity="info">{t("deliveryApp.offer.budget", "The client's budget: {{price}}.", { price: money(t, request.budget, lang) })}</Alert> : null}
            {suggestion ? (
                <Alert
                    severity="info"
                    icon={<PaymentsRoundedIcon />}
                    action={
                        String(suggestion.amount) !== String(price) ? (
                            <Button color="inherit" size="small" onClick={() => setPrice(String(suggestion.amount))}>
                                {t("deliveryApp.offer.useSuggestion", "Use it")}
                            </Button>
                        ) : null
                    }
                >
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {t("deliveryApp.offer.suggested", "Suggested price: {{price}}", { price: money(t, suggestion.amount, lang) })}
                    </Typography>
                    <Typography variant="caption" sx={{ display: "block" }}>{suggestionText(t, suggestion, lang)}</Typography>
                </Alert>
            ) : (
                !mine && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {t("deliveryApp.offer.noPricing", "Tip: fill in your prices in your delivery profile and get a suggested price for each request.")}{" "}
                        <Link component={RouterLink} to="/delivery-man/publish">{t("deliveryApp.offer.setPrices", "Set my prices")}</Link>
                    </Typography>
                )
            )}
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <TextField
                    type="number"
                    required
                    label={t("deliveryApp.offer.price", "My price")}
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.currency", "MAD")}</InputAdornment> }}
                    error={Boolean(errors.price)}
                    helperText={errors.price}
                />
                <TextField
                    type="datetime-local"
                    label={t("deliveryApp.offer.availableAt", "I can pick it up at")}
                    value={availableAt}
                    onChange={(event) => setAvailableAt(event.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                    error={Boolean(errors.availableAt)}
                    helperText={errors.availableAt}
                />
                <TextField
                    sx={{ gridColumn: "1 / -1" }}
                    label={t("deliveryApp.offer.message", "Message (optional)")}
                    placeholder={t("deliveryApp.offer.messageHint", "e.g. I am 5 minutes away, thermal bag")}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    inputProps={{ maxLength: 300 }}
                />
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                {mine?.status === "pending" && (
                    <Button color="inherit" disabled={busy} onClick={withdraw}>{t("deliveryApp.offer.withdraw", "Withdraw my price")}</Button>
                )}
                <Button variant="contained" disabled={busy} onClick={send}>
                    {mine?.status === "pending" ? t("deliveryApp.offer.update", "Change my price") : t("deliveryApp.offer.send", "Send my price")}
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

export default function DeliveryRequestPage() {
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
    const [codeOpen, setCodeOpen] = useState(false);
    const [code, setCode] = useState("");
    const [codeError, setCodeError] = useState("");
    const reached = location.state?.reached;

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/courier/requests/${id}`);
            setRequest(data.request);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryApp.details.requestNotFound", "Request not found."));
        }
    }, [id, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCourierLive((payload) => payload.type !== "chat:message" && load(), { match: (payload) => payload.requestId === id, pollMs: 45000 });
    const isClient = request?.role === "client";
    const { threads, reload: reloadThreads } = useDeliveryThreads(id, Boolean(isClient));
    const unreadOf = (courierId) => threads.find((thread) => thread.courierId === courierId)?.unread || 0;

    const act = async (call) => {
        try {
            setBusy(true);
            setError("");
            await call();
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryApp.me.actionFailed", "Something went wrong, try again."));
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
    const canCancel = request.status === "open" ? role === "client" : jobOn && ["accepted", "toPickup"].includes(request.jobStatus) && (role === "client" || role === "chosen");
    const carried = ["pickedUp", "onTheWay"].includes(request.jobStatus);
    const proofs = request.proofs || {};
    const sendProof = (step) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/jpeg,image/png,image/webp";
        input.capture = "environment";
        input.onchange = () => {
            const file = input.files?.[0];
            if (!file) return;
            const body = new FormData();
            body.append("step", step);
            body.append("image", file);
            act(() => axiosInstance.post(`/courier/requests/${request.id}/proof`, body));
        };
        input.click();
    };
    const closeWithCode = async () => {
        try {
            setBusy(true);
            setCodeError("");
            await axiosInstance.patch(`/courier/requests/${request.id}/status`, { status: "delivered", code });
            setCodeOpen(false);
            setCode("");
            await load();
        } catch (requestError) {
            setCodeError(requestError.response?.data?.message || t("deliveryApp.code.failed", "Unable to check the code."));
        } finally {
            setBusy(false);
        }
    };
    const proofBlock =
        proofs.pickup || proofs.delivery ? (
            <Stack direction="row" spacing={1.5} sx={{ mt: 2 }}>
                {[
                    ["pickup", t("deliveryApp.proof.pickup", "At pickup")],
                    ["delivery", t("deliveryApp.proof.delivery", "At delivery")],
                ]
                    .filter(([step]) => proofs[step])
                    .map(([step, label]) => (
                        <Box key={step} component="a" href={getImageUrl(proofs[step])} target="_blank" rel="noopener noreferrer" sx={{ textDecoration: "none", color: "inherit" }}>
                            <Box component="img" src={getImageUrl(proofs[step])} alt={label} sx={{ width: 110, height: 110, objectFit: "cover", borderRadius: 2, border: "1px solid", borderColor: "divider" }} />
                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>{label}</Typography>
                        </Box>
                    ))}
            </Stack>
        ) : null;
    const offerCouriers = new Set((request.offers || []).map((offer) => offer.courier?.id));
    const otherThreads = threads.filter((thread) => !offerCouriers.has(thread.courierId) && thread.courierId !== request.courier?.id);
    const next = JOB_NEXT[request.jobStatus];
    const hasMap = [request.pickup, request.destination].some((place) => place?.lat != null);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(role === "client" ? "/delivery-man/my-requests" : role === "chosen" ? "/delivery-man/jobs" : "/delivery-man/board")} sx={{ mb: 1.5 }}>
                {role === "client" ? t("deliveryApp.nav.myRequests", "My delivery requests") : role === "chosen" ? t("deliveryApp.nav.jobs", "My jobs") : t("deliveryApp.nav.board", "Requests for me")}
            </Button>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {reached !== undefined && role === "client" && request.status === "open" && (
                <Alert severity={reached ? "success" : "warning"} sx={{ mb: 2 }}>
                    {reached
                        ? t("deliveryApp.details.reached", "Your request was sent to {{count}} delivery men. Their prices appear here.", { count: reached })
                        : t("deliveryApp.details.reachedNone", "No delivery man matches your request yet. It stays open: new delivery men can still see it.")}
                </Alert>
            )}

            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.2fr) minmax(0,1fr)" }, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", borderTop: `4px solid ${color}` }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", mb: 2, gap: 1, flexWrap: "wrap" }}>
                            <Typography variant="h6" sx={{ fontWeight: 800 }}>
                                {role === "client" ? t("deliveryApp.details.titleClient", "My delivery") : t("deliveryApp.details.titleCourier", "Delivery request")}
                            </Typography>
                            <Chip label={requestStatusLabel(t, request)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                        </Stack>
                        <RequestSummary request={request} />
                        {request.client && role !== "client" && (
                            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mt: 2 }}>
                                <CourierAvatar person={request.client} size={36} />
                                <Box>
                                    <Typography sx={{ fontWeight: 700 }}>{request.client.name}</Typography>
                                    <RatingLine rating={request.client.rating} />
                                </Box>
                            </Stack>
                        )}
                        {request.status === "open" && (
                            <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
                                {t("deliveryApp.details.openUntil", "Open for prices until {{date}}.", { date: formatDateTime(request.expiresAt, lang) })}
                            </Typography>
                        )}
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 2 }}>
                            {canCancel && <Button color="error" variant="outlined" disabled={busy} onClick={() => setCancelOpen(true)}>{t("deliveryApp.details.cancel", "Cancel the delivery")}</Button>}
                            {role === "client" && (delivered || ["expired", "cancelled"].includes(request.status)) && (
                                <Button
                                    variant={delivered ? "contained" : "outlined"}
                                    startIcon={<ContentCopyRoundedIcon />}
                                    onClick={() => navigate(`/delivery-man/request?repeat=${request.id}${request.direct && request.courier?.id ? `&courier=${request.courier.id}` : ""}`)}
                                >
                                    {t("deliveryApp.details.repeat", "Repeat this delivery")}
                                </Button>
                            )}
                            {role === "client" && ["expired", "cancelled"].includes(request.status) && (
                                <Button variant="contained" startIcon={<ReplayRoundedIcon />} disabled={busy} onClick={() => act(async () => {
                                    const { data } = await axiosInstance.post(`/courier/requests/${request.id}/repost`);
                                    navigate(`/delivery-man/requests/${data.requestId}`, { state: { reached: data.reached } });
                                })}>
                                    {t("deliveryApp.details.repost", "Post it again")}
                                </Button>
                            )}
                        </Stack>
                    </Paper>
                    {hasMap && (
                        <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                            <PlacesMap
                                height={260}
                                places={[
                                    { ...request.pickup, color: "#16A34A", label: t("deliveryApp.request.from", "From") },
                                    { ...request.destination, color: "#DC2626", label: t("deliveryApp.request.to", "To") },
                                ]}
                            />
                        </Paper>
                    )}
                </Stack>

                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {/* CLIENT: the prices */}
                    {role === "client" && request.status === "open" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("deliveryApp.details.offers", "Prices received ({{count}})", { count: (request.offers || []).filter((offer) => offer.status === "pending").length })}</Typography>
                            <Stack spacing={1.5}>
                                {(request.offers || []).map((offer) => (
                                    <OfferCard
                                        key={offer.id}
                                        offer={offer}
                                        busy={busy}
                                        unread={unreadOf(offer.courier?.id)}
                                        onChat={() => setChatWith({ courierId: offer.courier.id, name: fullName(offer.courier) })}
                                        onAccept={() => act(() => axiosInstance.post(`/courier/requests/${request.id}/offers/${offer.id}/accept`))}
                                        onDecline={() => act(() => axiosInstance.post(`/courier/requests/${request.id}/offers/${offer.id}/decline`))}
                                    />
                                ))}
                                {!(request.offers || []).length && (
                                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 3, color: "text.secondary" }}>
                                        <CircularProgress size={26} />
                                        <Typography>{t("deliveryApp.details.waiting", "Waiting for the delivery men' prices… You will be told at once.")}</Typography>
                                    </Stack>
                                )}
                            </Stack>
                            {otherThreads.length > 0 && (
                                <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("deliveryApp.chat.otherCouriers", "Delivery men who wrote to you")}</Typography>
                                    <Stack spacing={1}>
                                        {otherThreads.map((thread) => (
                                            <Paper key={thread.courierId} variant="outlined" sx={{ p: 1.25, borderRadius: 2, display: "flex", alignItems: "center", gap: 1.25 }}>
                                                <CourierAvatar person={{ firstName: thread.name, profileImage: thread.profileImage }} size={36} />
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography sx={{ fontWeight: 700 }} noWrap>{thread.name}</Typography>
                                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">{thread.last?.text}</Typography>
                                                </Box>
                                                <ChatButton unread={thread.unread} onClick={() => setChatWith({ courierId: thread.courierId, name: thread.name })} />
                                            </Paper>
                                        ))}
                                    </Stack>
                                </Box>
                            )}
                        </Paper>
                    )}

                    {/* CLIENT: the chosen courier */}
                    {role === "client" && request.courier && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("deliveryApp.details.yourCourier", "Your delivery man")}</Typography>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => navigate(`/delivery-man/${request.courier.id}`)}>
                                <CourierAvatar person={request.courier} size={56} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography sx={{ fontWeight: 800 }}>{fullName(request.courier)}</Typography>
                                    <RatingLine rating={request.courier.rating} rides={request.courier.completedJobs} />
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {vehicleLabel(t, request.courier.vehicle?.type)}
                                        {request.courier.plate ? ` · ${request.courier.plate}` : ""}
                                    </Typography>
                                </Box>
                            </Stack>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mt: 1.5 }}>
                                {request.price ? <Chip color="info" label={money(t, request.price, lang)} sx={{ fontWeight: 800 }} /> : null}
                                {request.scheduledAt && <Chip variant="outlined" icon={<EventRoundedIcon />} label={formatDateTime(request.scheduledAt, lang)} />}
                            </Stack>
                            {request.contact && <Box sx={{ mt: 2 }}><ContactButtons contact={request.contact} /></Box>}
                            {request.deliveryCode && jobOn && (
                                <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: "tint.FDF2F8", border: "1px dashed #F472B6", textAlign: "center" }}>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("deliveryApp.code.give", "Delivery code: give it to the person who receives it")}</Typography>
                                    <Typography dir="ltr" sx={{ fontWeight: 900, fontSize: "2rem", letterSpacing: "0.4em", color: "tintText.9D174D" }}>{request.deliveryCode}</Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("deliveryApp.code.hint", "The delivery man types it to close the delivery. Never give it before you have the parcel.")}</Typography>
                                </Box>
                            )}
                            {carried && (
                                <Button fullWidth variant="outlined" color="success" startIcon={<DoneAllRoundedIcon />} disabled={busy} sx={{ mt: 1.5 }} onClick={() => act(() => axiosInstance.post(`/courier/requests/${request.id}/received`))}>
                                    {t("deliveryApp.code.received", "I received it")}
                                </Button>
                            )}
                            {proofBlock}
                            <Box sx={{ mt: 1 }}>
                                <ChatButton unread={unreadOf(request.courier.id)} onClick={() => setChatWith({ courierId: request.courier.id, name: fullName(request.courier) })} />
                            </Box>
                            {request.jobStatus !== "cancelled" && (
                                <>
                                    <Divider sx={{ my: 2 }} />
                                    <JobStepper request={request} />
                                </>
                            )}
                            {delivered && !request.rated && (
                                <Button variant="contained" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>{t("deliveryApp.rate.courier", "Rate the delivery man")}</Button>
                            )}
                        </Paper>
                    )}

                    {/* DELIVERYER: my price + chat */}
                    {role === "courier" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            {request.status === "open" ? (
                                <Stack spacing={2.5}>
                                    <Typography sx={{ fontWeight: 800 }}>{t("deliveryApp.offer.title", "Send your price")}</Typography>
                                    <OfferForm key={request.myOffer?.updatedAt || "new"} request={request} onSaved={load} />
                                    <Divider />
                                    <Box>
                                        <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("deliveryApp.chat.withClient", "Talk with the client")}</Typography>
                                        <DeliveryChat requestId={request.id} height={240} />
                                    </Box>
                                </Stack>
                            ) : (
                                <Alert severity="info">{t("deliveryApp.offer.closed", "This request is closed: the client chose another delivery man, or it ended.")}</Alert>
                            )}
                        </Paper>
                    )}

                    {/* CHOSEN DELIVERYER: the client, the next step, the chat */}
                    {role === "chosen" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("deliveryApp.details.yourJob", "Your job")}</Typography>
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
                                <Button
                                    fullWidth
                                    size="large"
                                    variant="contained"
                                    endIcon={next === "delivered" ? <PasswordRoundedIcon /> : <ArrowForwardRoundedIcon />}
                                    disabled={busy}
                                    sx={{ mt: 2 }}
                                    onClick={() => (next === "delivered" ? setCodeOpen(true) : act(() => axiosInstance.patch(`/courier/requests/${request.id}/status`, { status: next })))}
                                >
                                    {nextLabel(t, next)}
                                </Button>
                            )}
                            {request.jobStatus === "pickedUp" && (
                                <Button fullWidth variant="text" disabled={busy} sx={{ mt: 1 }} onClick={() => setCodeOpen(true)}>
                                    {t("deliveryApp.code.deliverNow", "Delivered already? Enter the code")}
                                </Button>
                            )}
                            {(jobOn || delivered) && (
                                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                                    {jobOn && (
                                        <Button size="small" variant="outlined" startIcon={<PhotoCameraOutlinedIcon />} disabled={busy} onClick={() => sendProof("pickup")}>
                                            {proofs.pickup ? t("deliveryApp.proof.changePickup", "New pickup photo") : t("deliveryApp.proof.addPickup", "Photo at pickup")}
                                        </Button>
                                    )}
                                    {(carried || delivered) && (
                                        <Button size="small" variant="outlined" startIcon={<PhotoCameraOutlinedIcon />} disabled={busy} onClick={() => sendProof("delivery")}>
                                            {proofs.delivery ? t("deliveryApp.proof.changeDelivery", "New delivery photo") : t("deliveryApp.proof.addDelivery", "Photo at delivery")}
                                        </Button>
                                    )}
                                </Stack>
                            )}
                            {proofBlock}
                            {delivered && !request.rated && (
                                <Button variant="outlined" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>{t("deliveryApp.rate.client", "Rate the client")}</Button>
                            )}
                            {request.jobStatus !== "cancelled" && (
                                <Box sx={{ mt: 2.5 }}>
                                    <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("deliveryApp.chat.withClient", "Talk with the client")}</Typography>
                                    <DeliveryChat requestId={request.id} height={220} />
                                </Box>
                            )}
                        </Paper>
                    )}

                    {request.status === "cancelled" && (
                        <Alert severity="warning" icon={<LocalShippingRoundedIcon />}>
                            {request.cancelledBy === "client"
                                ? t("deliveryApp.details.cancelledByClient", "Cancelled by the client.")
                                : request.cancelledBy === "courier"
                                  ? t("deliveryApp.details.cancelledByCourier", "Cancelled by the delivery man.")
                                  : t("deliveryApp.details.cancelled", "This delivery was cancelled.")}
                        </Alert>
                    )}
                </Stack>
            </Box>

            <CancelDialog
                open={cancelOpen}
                busy={busy}
                reasons={CANCEL_REASONS.filter((reason) => (role === "client" ? !["clientAbsent", "vehicleProblem", "shopClosed"].includes(reason) : ["vehicleProblem", "clientAbsent", "shopClosed", "dateChanged", "other"].includes(reason)))}
                title={t("deliveryApp.cancel.title", "Cancel this delivery?")}
                onClose={() => setCancelOpen(false)}
                onConfirm={(reason) =>
                    act(async () => {
                        await axiosInstance.post(`/courier/requests/${request.id}/cancel`, { reason });
                        setCancelOpen(false);
                    })
                }
            />
            <Dialog open={codeOpen} onClose={() => setCodeOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 800 }}>{t("deliveryApp.code.title", "Delivery code")}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>{t("deliveryApp.code.ask", "Ask the person who receives it for the 4-digit code.")}</Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
                        inputProps={{ inputMode: "numeric", dir: "ltr", style: { textAlign: "center", fontSize: "1.8rem", letterSpacing: "0.4em", fontWeight: 800 } }}
                        error={Boolean(codeError)}
                        helperText={codeError}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setCodeOpen(false)}>{t("deliveryApp.actions.cancel", "Cancel")}</Button>
                    <Button variant="contained" disabled={busy || code.length !== 4} onClick={closeWithCode}>{t("deliveryApp.code.confirm", "Confirm the delivery")}</Button>
                </DialogActions>
            </Dialog>
            <RateDialog
                open={rateOpen}
                url={`/courier/requests/${request.id}/review`}
                title={role === "client" ? t("deliveryApp.rate.courier", "Rate the delivery man") : t("deliveryApp.rate.client", "Rate the client")}
                onClose={() => setRateOpen(false)}
                onDone={() => {
                    setRateOpen(false);
                    load();
                }}
            />
            <DeliveryChatDialog open={Boolean(chatWith)} requestId={request.id} courierId={chatWith?.courierId} name={chatWith?.name || ""} onRead={reloadThreads} onClose={() => setChatWith(null)} />
        </Box>
    );
}
