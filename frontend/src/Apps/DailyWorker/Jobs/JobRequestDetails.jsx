// src/Apps/DailyWorker/Jobs/JobRequestDetails.jsx
//
// /daily-worker/jobs/:id — one job request.
//   client: the request, its status (worker found / completed / cancel /
//           reopen / delete) and the workers' answers (choose one -> he gets
//           the client's contact, the client sees his numbers).
//   worker: the request and his answer ("I'm interested" with message, price
//           and date, or "Not for me"); once chosen: the client's contact and address.

import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useFlashState } from "../../../Components/navigation/navHistory";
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
    DialogContentText,
    DialogTitle,
    InputAdornment,
    MenuItem,
    Paper,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import TimerOutlinedIcon from "@mui/icons-material/TimerOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import MicRoundedIcon from "@mui/icons-material/MicRounded";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import StarOutlineRoundedIcon from "@mui/icons-material/StarOutlineRounded";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ThumbUpAltOutlinedIcon from "@mui/icons-material/ThumbUpAltOutlined";
import ThumbDownAltOutlinedIcon from "@mui/icons-material/ThumbDownAltOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import EditRoundedIcon from "@mui/icons-material/EditRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { useGoBack } from "../../../Components/navigation/navHistory";
import {
    DescriptionText,
    DetailsBackButton,
    DetailsContainer,
    DetailsLayout,
    DetailsSection,
    FactGrid,
    MapLinkButton,
    MediaGallery,
    SidebarCard,
} from "../../../Components/ui/DetailsKit";
import WorkerAvatar from "../Components/WorkerAvatar";
import { labelOf, langOf, tradeName, tradeOf, useWorkerOptions } from "../workerOptions";
import { cityName, experienceText, formatNumber, fullName } from "../workerFormat";
import { STATUS_COLORS, budgetLabel, durationLabel, durationText, formatDay, jobMaterialsLabel, statusLabel, whenText } from "./jobFormat";

const waLink = (number) => `https://wa.me/${String(number).replace(/\D/g, "")}`;

function ContactButtons({ contact }) {
    if (!contact?.phone && !contact?.whatsappNumber) return null;
    return (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            {contact.phone && (
                <Button variant="contained" startIcon={<PhoneRoundedIcon />} component="a" href={`tel:${contact.phone}`}>
                    {contact.phone}
                </Button>
            )}
            {contact.whatsappNumber && (
                <Button
                    variant="contained"
                    startIcon={<WhatsAppIcon />}
                    component="a"
                    href={waLink(contact.whatsappNumber)}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ bgcolor: "#16A34A", "&:hover": { bgcolor: "#15803D" } }}
                >
                    WhatsApp
                </Button>
            )}
        </Stack>
    );
}

/* ---------------- Client: one answer of a worker ---------------- */

function ResponseCard({ response, options, canChoose, onChoose, busy, highlighted = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const worker = response.worker;
    const chosen = response.status === "chosen";
    const mad = (value) => `${formatNumber(value, lang)} ${t("workersApp.price.currency", "MAD")}`;

    return (
        <Paper
            id={`response-${response.id}`}
            variant="outlined"
            sx={{
                p: 2,
                borderRadius: 3,
                scrollMarginTop: 96,
                transition: "box-shadow .3s",
                ...(chosen && { borderColor: "success.main", bgcolor: "tint.F0FDF4" }),
                // The answer a notification pointed to.
                ...(highlighted && !chosen && { borderColor: "primary.main", bgcolor: "tint.EFF6FF", boxShadow: "0 0 0 3px rgba(37, 99, 235, .15)" }),
            }}
        >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                <WorkerAvatar src={worker.profileImage} gender={worker.gender} name={fullName(worker)} size={52} />
                <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Typography sx={{ fontWeight: 800 }}>{fullName(worker)}</Typography>
                        {chosen && <Chip size="small" color="success" icon={<CheckCircleRoundedIcon />} label={t("workersApp.jobs.response.chosenChip", "Chosen")} />}
                        {!chosen && worker.availableNow && <Chip size="small" color="success" variant="outlined" label={t("workersApp.availability.available", "Available")} />}
                    </Stack>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {[worker.trade && tradeName(options, worker, lang), worker.experienceYears != null && experienceText(t, worker.experienceYears), worker.baseCity && cityName(worker.baseCity, lang)]
                            .filter(Boolean)
                            .join(" · ")}
                    </Typography>
                </Box>
                <Box sx={{ textAlign: "end" }}>
                    {response.price ? (
                        <Typography sx={{ fontWeight: 800, color: "primary.main", whiteSpace: "nowrap" }}>
                            {response.priceType === "day" ? t("workersApp.price.perDay", "{{amount}} / day", { amount: mad(response.price) }) : mad(response.price)}
                        </Typography>
                    ) : (
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("workersApp.jobs.response.noPrice", "Price to discuss")}</Typography>
                    )}
                    {response.availableFrom && (
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {t("workersApp.jobs.response.availableFrom", "Available from {{date}}", { date: formatDay(response.availableFrom, lang) })}
                        </Typography>
                    )}
                </Box>
            </Stack>
            {response.message && (
                <Typography variant="body2" sx={{ mt: 1.5, whiteSpace: "pre-line" }}>
                    {response.message}
                </Typography>
            )}
            {chosen && worker.contact && (
                <Box sx={{ mt: 1.5 }}>
                    <ContactButtons contact={worker.contact} />
                </Box>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                {worker.profileId && (
                    <Button size="small" onClick={() => navigate(`/daily-worker/${worker.profileId}`)}>
                        {t("workersApp.jobs.response.profile", "See the profile")}
                    </Button>
                )}
                {!chosen && canChoose && (
                    <Button size="small" variant="contained" startIcon={<CheckCircleRoundedIcon />} disabled={busy} onClick={() => onChoose(response)}>
                        {t("workersApp.jobs.response.choose", "Choose this worker")}
                    </Button>
                )}
            </Stack>
        </Paper>
    );
}

/* ---------------- Worker: his answer ---------------- */

const emptyAnswer = () => ({ message: "", price: "", priceType: "job", availableFrom: "" });

function WorkerPanel({ request, onAnswered }) {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = request.myResponse;
    const [editing, setEditing] = useState(!mine || mine.decision === "declined");
    const [answer, setAnswer] = useState(() =>
        mine?.decision === "interested"
            ? { message: mine.message, price: mine.price != null ? String(mine.price) : "", priceType: mine.priceType || "job", availableFrom: mine.availableFrom ? String(mine.availableFrom).slice(0, 10) : "" }
            : emptyAnswer()
    );
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const send = async (decision) => {
        setBusy(true);
        setErrors({});
        setError("");
        try {
            const { data } = await axiosInstance.post(`/workers/jobs/${request.id}/respond`, decision === "declined" ? { decision } : { decision, ...answer });
            setEditing(false);
            onAnswered(data.response);
        } catch (requestError) {
            setErrors(requestError.response?.data?.errors || {});
            setError(requestError.response?.data?.message || t("workersApp.jobs.response.error", "Unable to send your answer."));
        } finally {
            setBusy(false);
        }
    };

    if (mine?.status === "chosen") {
        const client = request.client || {};
        return (
            <SidebarCard>
                {request.status === "completed" && (
                    <Button fullWidth variant="contained" color="warning" startIcon={<StarOutlineRoundedIcon />} onClick={() => navigate("/daily-worker/reviews?tab=toReview")} sx={{ mb: 2 }}>
                        {t("workersApp.jobs.actions.rateClient", "Rate the client")}
                    </Button>
                )}
                <Alert severity="success" icon={<CheckCircleRoundedIcon />} sx={{ mb: 2 }}>
                    {t("workersApp.jobs.response.chosenText", "{{name}} chose you for this job. Call to agree on the details.", { name: fullName(client) })}
                </Alert>
                <ContactButtons contact={client.contact} />
                {(request.address || request.mapLink) && (
                    <Box sx={{ mt: 2 }}>
                        <Typography variant="overline" sx={{ color: "text.secondary" }}>{t("workersApp.jobs.details.address", "Address")}</Typography>
                        {request.address && <Typography sx={{ fontWeight: 700 }}>{request.address}</Typography>}
                        {request.mapLink && <MapLinkButton href={request.mapLink} label={t("workersApp.details.openMap", "Open in Google Maps")} />}
                    </Box>
                )}
            </SidebarCard>
        );
    }

    if (request.status !== "open") {
        return (
            <SidebarCard>
                <Alert severity="info">
                    {request.status === "filled" || request.status === "completed"
                        ? t("workersApp.jobs.response.taken", "The client found a worker for this job.")
                        : t("workersApp.jobs.response.closed", "This request is closed.")}
                </Alert>
            </SidebarCard>
        );
    }

    if (!editing && mine) {
        return (
            <SidebarCard>
                <Typography variant="overline" sx={{ color: "text.secondary" }}>{t("workersApp.jobs.response.yourAnswer", "Your answer")}</Typography>
                {mine.decision === "interested" ? (
                    <>
                        <Chip color="primary" label={t("workersApp.jobs.response.sent", "Answer sent")} sx={{ fontWeight: 700, my: 1 }} />
                        <Typography variant="body2" sx={{ whiteSpace: "pre-line" }}>{mine.message}</Typography>
                        {mine.price && (
                            <Typography sx={{ fontWeight: 800, mt: 1 }}>
                                {`${formatNumber(mine.price, lang)} ${t("workersApp.price.currency", "MAD")}`} {mine.priceType === "day" ? t("workersApp.jobs.response.perDay", "per day") : t("workersApp.jobs.response.forJob", "for the job")}
                            </Typography>
                        )}
                        <Typography variant="caption" sx={{ display: "block", color: "text.secondary", mt: 1 }}>
                            {t("workersApp.jobs.response.waiting", "The client gets your answer. If you are chosen, you get the client's number.")}
                        </Typography>
                    </>
                ) : (
                    <Typography sx={{ my: 1 }}>{t("workersApp.jobs.response.declinedText", "You said this job is not for you.")}</Typography>
                )}
                <Button sx={{ mt: 1.5 }} onClick={() => setEditing(true)}>{t("workersApp.jobs.response.change", "Change my answer")}</Button>
            </SidebarCard>
        );
    }

    return (
        <SidebarCard>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("workersApp.jobs.response.title", "Interested in this job?")}</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                {t("workersApp.jobs.response.subtitle", "Send your price and when you can come. The client chooses and calls you.")}
            </Typography>
            {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
            <Stack spacing={1.5}>
                <TextField
                    multiline
                    minRows={3}
                    required
                    label={t("workersApp.jobs.response.message", "Message to the client")}
                    placeholder={t("workersApp.jobs.response.messagePlaceholder", "e.g. I can come Saturday morning. I have done this kind of work many times.")}
                    value={answer.message}
                    onChange={(event) => setAnswer((current) => ({ ...current, message: event.target.value }))}
                    error={Boolean(errors.message)}
                    helperText={errors.message || `${answer.message.length} / 600`}
                    slotProps={{ htmlInput: { maxLength: 600 } }}
                />
                <Stack direction="row" spacing={1}>
                    <TextField
                        type="number"
                        label={t("workersApp.jobs.response.price", "Your price (optional)")}
                        value={answer.price}
                        onChange={(event) => setAnswer((current) => ({ ...current, price: event.target.value }))}
                        error={Boolean(errors.price)}
                        helperText={errors.price}
                        slotProps={{ htmlInput: { min: 1 }, input: { endAdornment: <InputAdornment position="end">MAD</InputAdornment> } }}
                        sx={{ flex: 1 }}
                    />
                    <TextField select value={answer.priceType} onChange={(event) => setAnswer((current) => ({ ...current, priceType: event.target.value }))} sx={{ width: 140 }}>
                        <MenuItem value="job">{t("workersApp.jobs.response.forJob", "for the job")}</MenuItem>
                        <MenuItem value="day">{t("workersApp.jobs.response.perDay", "per day")}</MenuItem>
                    </TextField>
                </Stack>
                <TextField
                    type="date"
                    label={t("workersApp.jobs.response.availableFromField", "I can start on (optional)")}
                    value={answer.availableFrom}
                    onChange={(event) => setAnswer((current) => ({ ...current, availableFrom: event.target.value }))}
                    error={Boolean(errors.availableFrom)}
                    helperText={errors.availableFrom}
                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: new Date().toISOString().slice(0, 10) } }}
                />
                <Button variant="contained" size="large" startIcon={<ThumbUpAltOutlinedIcon />} disabled={busy} onClick={() => send("interested")}>
                    {busy ? <CircularProgress size={20} color="inherit" /> : t("workersApp.jobs.response.interested", "I'm interested")}
                </Button>
                <Button color="inherit" startIcon={<ThumbDownAltOutlinedIcon />} disabled={busy} onClick={() => send("declined")}>
                    {t("workersApp.jobs.response.notForMe", "Not for me")}
                </Button>
            </Stack>
        </SidebarCard>
    );
}

/* ---------------- Client: status ---------------- */

function StatusPanel({ request, onStatus, onDelete, busy }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [confirm, setConfirm] = useState(null);
    const actions = {
        open: [
            { to: "filled", label: t("workersApp.jobs.actions.filled", "I found my worker"), icon: <CheckCircleRoundedIcon />, variant: "contained" },
            { to: "completed", label: t("workersApp.jobs.actions.completed", "The job is done"), icon: <DoneAllRoundedIcon />, variant: "outlined" },
            { to: "cancelled", label: t("workersApp.jobs.actions.cancel", "Cancel the request"), icon: <CloseRoundedIcon />, variant: "text", confirm: true },
        ],
        filled: [
            { to: "completed", label: t("workersApp.jobs.actions.completed", "The job is done"), icon: <DoneAllRoundedIcon />, variant: "contained" },
            { to: "open", label: t("workersApp.jobs.actions.reopen", "Reopen to other workers"), icon: <ReplayRoundedIcon />, variant: "outlined" },
            { to: "cancelled", label: t("workersApp.jobs.actions.cancel", "Cancel the request"), icon: <CloseRoundedIcon />, variant: "text", confirm: true },
        ],
        expired: request.dateMode === "date" ? [] : [{ to: "open", label: t("workersApp.jobs.actions.reopen", "Reopen to other workers"), icon: <ReplayRoundedIcon />, variant: "outlined" }],
        completed: [],
        cancelled: [],
    }[request.status] || [];

    const hint = {
        open: t("workersApp.jobs.statusHint.open", "Workers can still answer. Choose one below, or mark the request when you found someone."),
        filled: t("workersApp.jobs.statusHint.filled", "Other workers can no longer answer. Mark the job done when it is finished."),
        completed: t("workersApp.jobs.statusHint.completed", "Job done. Thank you!"),
        cancelled: t("workersApp.jobs.statusHint.cancelled", "This request is cancelled."),
        expired: request.dateMode === "date" ? t("workersApp.jobs.statusHint.expiredDate", "The date passed. Post a new request with a new date.") : t("workersApp.jobs.statusHint.expired", "This request expired."),
    }[request.status];

    return (
        <SidebarCard>
            <Typography variant="overline" sx={{ color: "text.secondary" }}>{t("workersApp.jobs.details.status", "Status")}</Typography>
            <Box sx={{ my: 1 }}>
                <Chip label={statusLabel(t, request.status)} color={STATUS_COLORS[request.status] || "default"} sx={{ fontWeight: 800 }} />
            </Box>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>{hint}</Typography>
            <Stack spacing={1}>
                {/* Job done: rate the chosen workers (shared reviews, "To review"). */}
                {request.status === "completed" && (request.chosenCount || 0) > 0 && (
                    <Button variant="contained" color="warning" startIcon={<StarOutlineRoundedIcon />} onClick={() => navigate("/daily-worker/reviews?tab=toReview")}>
                        {t("workersApp.jobs.actions.rate", "Rate the workers")}
                    </Button>
                )}
                {request.status === "open" && (
                    <Button variant="outlined" startIcon={<EditRoundedIcon />} disabled={busy} onClick={() => navigate(`/daily-worker/jobs/${request.id}/edit`)}>
                        {t("workersApp.jobs.actions.edit", "Edit the request")}
                    </Button>
                )}
                {actions.map((action) => (
                    <Button key={action.to} variant={action.variant} startIcon={action.icon} disabled={busy} color={action.to === "cancelled" ? "error" : "primary"} onClick={() => (action.confirm ? setConfirm(action) : onStatus(action.to))}>
                        {action.label}
                    </Button>
                ))}
                <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirm({ to: "delete" })}>
                    {t("workersApp.jobs.actions.delete", "Delete the request")}
                </Button>
            </Stack>
            <Dialog open={Boolean(confirm)} onClose={() => setConfirm(null)}>
                <DialogTitle>{confirm?.to === "delete" ? t("workersApp.jobs.actions.deleteTitle", "Delete this request?") : t("workersApp.jobs.actions.cancelTitle", "Cancel this request?")}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{t("workersApp.jobs.actions.confirmText", "Interested workers are told the job is cancelled.")}</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)}>{t("workersApp.mine.cancel", "Cancel")}</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            const action = confirm;
                            setConfirm(null);
                            if (action.to === "delete") onDelete();
                            else onStatus(action.to);
                        }}
                    >
                        {t("workersApp.jobs.actions.confirm", "Yes")}
                    </Button>
                </DialogActions>
            </Dialog>
        </SidebarCard>
    );
}

/* ---------------- Page ---------------- */

export default function JobRequestDetails() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const location = useLocation();
    const [params] = useSearchParams();
    // ?response=<id>: the answer a notification is about.
    const focusResponse = params.get("response") || "";
    const flash = useFlashState();
    const goBack = useGoBack("/daily-worker/jobs/mine");
    const { options } = useWorkerOptions();

    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState(
        flash?.updated
            ? t("workersApp.jobs.details.updated", "Your request is updated. Workers who answered are told.")
            : location.state?.posted
              ? t("workersApp.jobs.details.posted", "Your request is posted. Matching workers are being notified.")
              : ""
    );

    // Bump to load the request again (after an action).
    const [version, setVersion] = useState(0);
    const reload = () => setVersion((value) => value + 1);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/workers/jobs/${id}`)
            .then(({ data: response }) => {
                if (cancelled) return;
                setData(response);
                setError(null);
            })
            .catch(
                (requestError) =>
                    !cancelled &&
                    setError({ code: requestError.response?.data?.code, message: requestError.response?.data?.message || t("workersApp.jobs.details.error", "Unable to load this request.") })
            );
        return () => {
            cancelled = true;
        };
        // location.key: a click on a notification reloads the page, even on the same request.
    }, [id, version, location.key, t]);

    // Show the answer the notification is about.
    useEffect(() => {
        if (!data || !focusResponse) return;
        const element = document.getElementById(`response-${focusResponse}`);
        if (element) element.scrollIntoView({ behavior: "smooth", block: "center" });
    }, [data, focusResponse]);

    const changeStatus = async (status) => {
        setBusy(true);
        try {
            await axiosInstance.patch(`/workers/jobs/${id}/status`, { status });
            reload();
            setNotice(t("workersApp.jobs.details.statusSaved", "Status updated."));
        } catch (requestError) {
            setNotice(requestError.response?.data?.message || t("workersApp.mine.actionError", "Something went wrong. Try again."));
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        setBusy(true);
        try {
            await axiosInstance.delete(`/workers/jobs/${id}`);
            navigate("/daily-worker/jobs/mine", { replace: true });
        } catch (requestError) {
            setNotice(requestError.response?.data?.message || t("workersApp.mine.actionError", "Something went wrong. Try again."));
            setBusy(false);
        }
    };

    const choose = async (response) => {
        setBusy(true);
        try {
            await axiosInstance.post(`/workers/jobs/${id}/choose/${response.id}`);
            reload();
            setNotice(t("workersApp.jobs.details.chosen", "{{name}} is chosen and received your contact. You can call now.", { name: fullName(response.worker) }));
        } catch (requestError) {
            setNotice(requestError.response?.data?.message || t("workersApp.mine.actionError", "Something went wrong. Try again."));
        } finally {
            setBusy(false);
        }
    };

    if (!data && !error) {
        return (
            <DetailsContainer>
                <Stack sx={{ alignItems: "center", py: 10 }}>
                    <CircularProgress />
                </Stack>
            </DetailsContainer>
        );
    }

    if (error) {
        return (
            <DetailsContainer>
                <DetailsBackButton onClick={() => goBack()} label={t("workersApp.details.back", "Back")} />
                {error.code === "WORKER_PROFILE_REQUIRED" ? (
                    <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 6 }}>
                        <EngineeringOutlinedIcon sx={{ fontSize: 56, color: "primary.main" }} />
                        <Typography variant="h6">{t("workersApp.jobs.details.workersOnly", "Job requests are for workers")}</Typography>
                        <Typography sx={{ color: "text.secondary", maxWidth: 460 }}>{error.message}</Typography>
                        <Button variant="contained" onClick={() => navigate("/daily-worker/publish")}>{t("workersApp.fab.label", "Publish my profile")}</Button>
                    </Stack>
                ) : (
                    <Alert severity="error">{error.message}</Alert>
                )}
            </DetailsContainer>
        );
    }

    const { request, role, responses = [] } = data;
    const isClient = role === "owner";
    const trade = tradeOf(options, request.trade);
    const specialty = labelOf(trade?.specialties?.find((item) => item.id === request.specialty), lang);
    const canChoose = isClient && ["open", "filled"].includes(request.status);

    const facts = [
        { icon: <PlaceOutlinedIcon />, label: t("workersApp.jobs.details.where", "Where"), value: [request.neighborhood, cityName(request.city, lang)].filter(Boolean).join(", ") },
        { icon: <EventOutlinedIcon />, label: t("workersApp.jobs.details.when", "When"), value: whenText(t, request, lang) },
        { icon: <TimerOutlinedIcon />, label: t("workersApp.jobs.details.duration", "Duration"), value: durationLabel(t, request) },
        { icon: <GroupsOutlinedIcon />, label: t("workersApp.jobs.details.workers", "Workers needed"), value: String(request.workersNeeded) },
        { icon: <PaymentsOutlinedIcon />, label: t("workersApp.jobs.details.budget", "Budget"), value: budgetLabel(t, request, lang) },
        { icon: <Inventory2OutlinedIcon />, label: t("workersApp.form.materials", "Materials"), value: jobMaterialsLabel(t, request.materials) },
    ];

    const main = (
        <>
            <DetailsSection>
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 1 }}>
                    <Chip label={tradeName(options, request, lang, t("workersApp.trade.other", "Other"))} color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
                    {specialty && <Chip label={specialty} size="small" />}
                    <Chip label={statusLabel(t, request.status)} color={STATUS_COLORS[request.status] || "default"} size="small" sx={{ fontWeight: 700 }} />
                </Stack>
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, fontSize: { xs: "1.5rem", md: "1.9rem" } }}>
                    {request.title}
                </Typography>
                {request.client && !isClient && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                        {t("workersApp.jobs.details.postedBy", "Posted by {{name}} on {{date}}", { name: fullName(request.client), date: formatDay(request.createdAt, lang) })}
                    </Typography>
                )}
                {request.description && (
                    <Box sx={{ mt: 2 }}>
                        <DescriptionText>{request.description}</DescriptionText>
                    </Box>
                )}
                {request.audio && (
                    <Box sx={{ mt: 2, p: 1.5, borderRadius: 3, bgcolor: "neutral.50", border: "1px solid", borderColor: "divider" }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                            <MicRoundedIcon color="primary" />
                            <Typography sx={{ fontWeight: 700 }}>
                                {t("workersApp.jobs.card.voice", "Voice note")}
                                {request.audio.duration ? ` · ${durationText(request.audio.duration)}` : ""}
                            </Typography>
                        </Stack>
                        <Box component="audio" controls preload="none" src={getImageUrl(request.audio.path)} sx={{ width: "100%" }} />
                    </Box>
                )}
            </DetailsSection>

            <DetailsSection title={t("workersApp.jobs.details.infoTitle", "The job")} icon={<EventOutlinedIcon />}>
                <FactGrid items={facts} minWidth={180} />
                {request.hasPrivateLocation && !request.address && !request.mapLink && (
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5, color: "text.secondary", alignItems: "center" }}>
                        <LockOutlinedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="caption">{t("workersApp.jobs.details.privateAddress", "The exact address is shared with the worker the client chooses.")}</Typography>
                    </Stack>
                )}
                {isClient && (request.address || request.mapLink) && (
                    <Box sx={{ mt: 1.5 }}>
                        {request.address && <Typography variant="body2"><strong>{t("workersApp.jobs.details.address", "Address")}:</strong> {request.address}</Typography>}
                        {request.mapLink && <MapLinkButton href={request.mapLink} label={t("workersApp.details.openMap", "Open in Google Maps")} />}
                    </Box>
                )}
            </DetailsSection>

            {(request.photos?.length > 0 || request.document) && (
                <DetailsSection title={t("workersApp.jobs.details.files", "Photos and documents")} icon={<PictureAsPdfOutlinedIcon />}>
                    {request.photos?.length > 0 && <MediaGallery images={request.photos.map((photo) => getImageUrl(photo.path))} alt={request.title} />}
                    {request.document && (
                        <Button sx={{ mt: request.photos?.length ? 2 : 0 }} variant="outlined" startIcon={<PictureAsPdfOutlinedIcon />} component="a" href={request.document.path} target="_blank" rel="noopener noreferrer">
                            {request.document.name || t("workersApp.jobs.details.pdf", "Open the PDF")}
                        </Button>
                    )}
                </DetailsSection>
            )}

            {(isClient || role === "admin") && (
                <DetailsSection
                    title={t("workersApp.jobs.details.answers", "Workers' answers")}
                    subtitle={
                        responses.length
                            ? t("workersApp.jobs.card.interested", "{{count}} interested workers", { count: responses.length })
                            : t("workersApp.jobs.details.noAnswers", "No answer yet. Matching workers were notified: {{count}}.", { count: request.notifiedCount || 0 })
                    }
                    icon={<ForumOutlinedIcon />}
                >
                    <Stack spacing={1.5}>
                        {responses.map((response) => (
                            <ResponseCard
                                key={response.id}
                                response={response}
                                options={options}
                                canChoose={canChoose}
                                onChoose={choose}
                                busy={busy}
                                highlighted={response.id === focusResponse}
                            />
                        ))}
                    </Stack>
                    {canChoose && request.workersNeeded > 1 && (
                        <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
                            {t("workersApp.jobs.details.chooseMany", "You need {{count}} workers: the request is marked \"Worker found\" when you chose them all.", { count: request.workersNeeded })}
                        </Typography>
                    )}
                </DetailsSection>
            )}
        </>
    );

    const sidebar = isClient ? (
        <StatusPanel request={request} onStatus={changeStatus} onDelete={remove} busy={busy} />
    ) : role === "worker" ? (
        <WorkerPanel
            key={request.myResponse?.id || "new"}
            request={request}
            onAnswered={(response) => {
                setData((current) => ({ ...current, request: { ...current.request, myResponse: response } }));
                setNotice(response.decision === "interested" ? t("workersApp.jobs.response.sentNotice", "Your answer is sent to the client.") : t("workersApp.jobs.response.declinedNotice", "This job is hidden from your list."));
            }}
        />
    ) : (
        // Admin: who posted it.
        <SidebarCard>
            <Typography variant="overline" sx={{ color: "text.secondary" }}>{t("workersApp.jobs.details.client", "Client")}</Typography>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{fullName(request.client)}</Typography>
            <ContactButtons contact={request.client?.contact} />
        </SidebarCard>
    );

    return (
        <DetailsContainer>
            <DetailsBackButton onClick={() => goBack()} label={t("workersApp.details.back", "Back")} />
            {notice && (
                <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
                    {notice}
                </Alert>
            )}
            <DetailsLayout main={main} sidebar={sidebar} />
        </DetailsContainer>
    );
}
