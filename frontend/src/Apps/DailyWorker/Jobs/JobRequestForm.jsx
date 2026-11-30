// src/Apps/DailyWorker/Jobs/JobRequestForm.jsx
//
// /daily-worker/jobs/new       post a job request
// /daily-worker/jobs/:id/edit  edit my open request (workers who answered are told)
//
// A client describes a job: trade, what to do (text
// and/or a voice note), where, when, how many workers, budget, photos, a PDF.
// Workers whose profile matches are notified and answer.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, IconButton, InputAdornment, Snackbar, Stack, TextField, Typography } from "@mui/material";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import { useGoBack, useReturnAfterSave } from "../../../Components/navigation/navHistory";
import getImageUrl from "../../../utils/getImageUrl";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import MicRoundedIcon from "@mui/icons-material/MicRounded";
import MapLinkAdornment from "../../../Components/MapPicker/MapLinkAdornment";
import { joinHint } from "../../../Components/MapPicker/mapLinkUtils";
import {
    ChoiceChips,
    FieldGroupTitle,
    FormGrid,
    FormPage,
    FormPageHeader,
    FormSection,
    FormSubmitBar,
    FullRow,
    ImagePreviewGrid,
    UploadDropzone,
} from "../../../Components/ui/FormKit";
import { labelOf, langOf, tradeFilter, tradeOf, useWorkerOptions } from "../workerOptions";
import VoiceRecorder from "./VoiceRecorder";

const MAX_PHOTOS = 4;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE = 5 * 1024 * 1024;

const today = () => new Date().toISOString().slice(0, 10);

const initialForm = () => ({
    trade: "",
    customTrade: "",
    specialty: "",
    title: "",
    description: "",
    city: "",
    neighborhood: "",
    address: "",
    mapLink: "",
    dateMode: "date",
    date: today(),
    timeOfDay: "any",
    duration: "day",
    days: "2",
    workersNeeded: "1",
    budgetType: "quote",
    budget: "",
    materials: "discuss",
});

export default function JobRequestForm() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = Boolean(id);
    const goBack = useGoBack(isEdit ? `/daily-worker/jobs/${id}` : "/daily-worker/jobs/mine");
    const returnAfterSave = useReturnAfterSave();
    const { options, loading: optionsLoading } = useWorkerOptions();

    const [form, setForm] = useState(initialForm);
    // photos: { key, file } (new) or { key, path } (already saved, edit mode)
    const [photos, setPhotos] = useState([]);
    const [audio, setAudio] = useState(null);
    const [pdf, setPdf] = useState(null);
    // Edit mode: saved voice note and PDF, kept unless removed or replaced.
    const [savedAudio, setSavedAudio] = useState(null);
    const [savedPdf, setSavedPdf] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [loading, setLoading] = useState(isEdit);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState(null);
    const [canPublish, setCanPublish] = useState(true);
    const photoInput = useRef(null);
    const pdfInput = useRef(null);

    // Edit: load my request into the form.
    useEffect(() => {
        if (!isEdit) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/workers/jobs/${id}`)
            .then(({ data }) => {
                if (cancelled) return;
                const job = data.request;
                if (data.role !== "owner") throw new Error(t("workersApp.jobs.form.notYours", "You can only edit your own requests."));
                if (job.status !== "open") throw new Error(t("workersApp.jobs.form.notOpen", "Only an open request can be edited."));
                setForm({
                    trade: job.trade,
                    customTrade: job.customTrade || "",
                    specialty: job.specialty || "",
                    title: job.title,
                    description: job.description || "",
                    city: job.city,
                    neighborhood: job.neighborhood || "",
                    address: job.address || "",
                    mapLink: job.mapLink || "",
                    dateMode: job.dateMode,
                    date: job.date ? String(job.date).slice(0, 10) : today(),
                    timeOfDay: job.timeOfDay,
                    duration: job.duration,
                    days: job.days ? String(job.days) : "2",
                    workersNeeded: String(job.workersNeeded || 1),
                    budgetType: job.budgetType,
                    budget: job.budget != null ? String(job.budget) : "",
                    materials: job.materials,
                });
                setPhotos((job.photos || []).map((photo) => ({ key: photo.path, path: photo.path })));
                setSavedAudio(job.audio || null);
                setSavedPdf(job.document || null);
            })
            .catch((error) => !cancelled && setLoadError(error.response?.data?.message || error.message || t("workersApp.jobs.details.error", "Unable to load this request.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [id, isEdit, t]);

    // The worker you choose gets your number: it must be verified.
    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/workers/me")
            .then(({ data }) => !cancelled && setCanPublish(data.contact?.canPublish !== false))
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const error = (field) => errors[field] || "";

    const other = options?.other || "other";
    const tradeOptions = useMemo(() => {
        const groups = new Map((options?.groups || []).map((group) => [group.id, labelOf(group, lang)]));
        return [
            ...(options?.trades || []).map((trade) => ({ id: trade.id, label: labelOf(trade, lang), group: groups.get(trade.group) || "" })),
            { id: other, label: t("workersApp.jobs.form.otherTrade", "Other (I type it)"), group: t("workersApp.trade.otherGroup", "Other") },
        ];
    }, [options, lang, other, t]);
    const tradeValue = tradeOptions.find((option) => option.id === form.trade) || null;
    const specialties = (tradeOf(options, form.trade)?.specialties || []).map((specialty) => ({ value: specialty.id, label: labelOf(specialty, lang) }));
    const cityOf = (name) => moroccanCities.find((city) => city.en === name) || null;
    const cityLabel = (option) => (lang === "ar" ? option.ar || option.en : option.en);

    const photoPreviews = useMemo(
        () => photos.map((photo) => ({ key: photo.key, src: photo.file ? URL.createObjectURL(photo.file) : getImageUrl(photo.path), alt: "", local: Boolean(photo.file) })),
        [photos]
    );
    useEffect(() => () => photoPreviews.forEach((item) => item.local && URL.revokeObjectURL(item.src)), [photoPreviews]);

    const addPhotos = (fileList) => {
        const files = [...(fileList || [])];
        const ok = files.filter((file) => PHOTO_TYPES.includes(file.type) && file.size <= MAX_FILE);
        if (ok.length < files.length) setToast({ severity: "warning", message: t("workersApp.form.photoRejected", "Some photos were skipped: JPG, PNG or WEBP up to 5 MB.") });
        setPhotos((current) => [...current, ...ok.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))].slice(0, MAX_PHOTOS));
    };

    const choosePdf = (fileList) => {
        const file = fileList?.[0];
        if (!file) return;
        if (file.type !== "application/pdf" || file.size > MAX_FILE) {
            setToast({ severity: "warning", message: t("workersApp.jobs.form.pdfRejected", "Only a PDF up to 5 MB can be attached.") });
            return;
        }
        setPdf(file);
    };

    const submit = async (event) => {
        event?.preventDefault();
        setSaving(true);
        setErrors({});
        try {
            const payload = new FormData();
            // Edit: which saved files stay.
            const keep = { photos: photos.filter((photo) => photo.path).map((photo) => photo.path), audio: Boolean(savedAudio), document: Boolean(savedPdf) };
            payload.append("data", JSON.stringify(isEdit ? { ...form, keep } : form));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("photos", photo.file));
            if (audio) payload.append("audio", audio);
            if (pdf) payload.append("document", pdf);
            if (isEdit) {
                await axiosInstance.patch(`/workers/jobs/${id}`, payload);
                // Back on the request; Back from there does not return to this form.
                returnAfterSave(`/daily-worker/jobs/${id}`, { updated: true });
            } else {
                const { data } = await axiosInstance.post("/workers/jobs", payload);
                navigate(`/daily-worker/jobs/${data.request.id}`, { replace: true, state: { posted: true } });
            }
        } catch (requestError) {
            const response = requestError.response?.data || {};
            setErrors(response.errors || {});
            setToast({ severity: "error", message: response.message || t("workersApp.jobs.form.error", "Unable to post your request.") });
            setTimeout(() => document.querySelector(".Mui-error")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
        } finally {
            setSaving(false);
        }
    };

    if (loadError) {
        return (
            <FormPage>
                <Alert severity="error">{loadError}</Alert>
            </FormPage>
        );
    }

    if (optionsLoading || loading) {
        return (
            <FormPage>
                <Stack sx={{ alignItems: "center", py: 10 }}>
                    <CircularProgress />
                </Stack>
            </FormPage>
        );
    }

    const amountLabel = form.budgetType === "day" ? t("workersApp.jobs.form.budgetDay", "Budget per day (MAD)") : t("workersApp.jobs.form.budgetJob", "Budget for the whole job (MAD)");

    return (
        <FormPage>
            <FormPageHeader
                icon={isEdit ? <EditNoteRoundedIcon /> : <CampaignOutlinedIcon />}
                badge={isEdit ? t("workersApp.form.editBadge", "Edit") : t("workersApp.jobs.form.badge", "Job request")}
                title={isEdit ? t("workersApp.jobs.form.editTitle", "Edit your job request") : t("workersApp.jobs.form.title", "Find a worker for your job")}
                subtitle={t("workersApp.jobs.form.subtitle", "Describe the job: workers of this trade in your city are notified and send you their price. You choose who you want.")}
            />

            {!canPublish && (
                <Alert
                    severity="warning"
                    sx={{ mb: 3, borderRadius: 3 }}
                    action={
                        <Button color="inherit" size="small" component={RouterLink} to="/setting">
                            {t("workersApp.form.openSettings", "Settings")}
                        </Button>
                    }
                >
                    {t("workersApp.jobs.form.verifyContact", "Verify your phone or WhatsApp number in Settings first: the worker you choose needs a way to reach you.")}
                </Alert>
            )}

            <Box component="form" onSubmit={submit} noValidate sx={{ display: "grid", gap: { xs: 2.5, md: 3 } }}>
                {/* 1. What */}
                <FormSection number={1} icon={<WorkOutlineRoundedIcon />} title={t("workersApp.jobs.form.whatTitle", "What do you need?")} subtitle={t("workersApp.jobs.form.whatSubtitle", "The trade, and the job in a few words or a voice note.")}>
                    <FormGrid columns={2}>
                        <Autocomplete
                            options={tradeOptions}
                            filterOptions={tradeFilter(options)}
                            groupBy={(option) => option.group}
                            value={tradeValue}
                            onChange={(_, option) => setForm((current) => ({ ...current, trade: option?.id || "", specialty: "" }))}
                            getOptionLabel={(option) => option.label}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            renderInput={(props) => (
                                <TextField {...props} required label={t("workersApp.jobs.form.trade", "Trade you need")} error={Boolean(error("trade"))} helperText={error("trade") || t("workersApp.form.tradeHelp", "Type to search: plombier, zellige, peintre…")} />
                            )}
                        />
                        {form.trade === other ? (
                            <TextField
                                required
                                label={t("workersApp.jobs.form.customTrade", "Which trade?")}
                                value={form.customTrade}
                                onChange={(event) => set("customTrade", event.target.value)}
                                error={Boolean(error("customTrade"))}
                                helperText={error("customTrade")}
                                slotProps={{ htmlInput: { maxLength: 60 } }}
                            />
                        ) : (
                            <TextField
                                required
                                label={t("workersApp.jobs.form.titleField", "Title")}
                                placeholder={t("workersApp.jobs.form.titlePlaceholder", "e.g. Water leak under the kitchen sink")}
                                value={form.title}
                                onChange={(event) => set("title", event.target.value)}
                                error={Boolean(error("title"))}
                                helperText={error("title")}
                                slotProps={{ htmlInput: { maxLength: 100 } }}
                            />
                        )}
                        {form.trade === other && (
                            <FullRow>
                                <TextField
                                    fullWidth
                                    required
                                    label={t("workersApp.jobs.form.titleField", "Title")}
                                    placeholder={t("workersApp.jobs.form.titlePlaceholder", "e.g. Water leak under the kitchen sink")}
                                    value={form.title}
                                    onChange={(event) => set("title", event.target.value)}
                                    error={Boolean(error("title"))}
                                    helperText={error("title")}
                                    slotProps={{ htmlInput: { maxLength: 100 } }}
                                />
                            </FullRow>
                        )}
                        {specialties.length > 0 && (
                            <FullRow>
                                <FieldGroupTitle>{t("workersApp.jobs.form.specialty", "Kind of work (optional)")}</FieldGroupTitle>
                                <ChoiceChips size="small" options={specialties} value={form.specialty} onChange={(value) => set("specialty", value === form.specialty ? "" : value)} />
                            </FullRow>
                        )}
                        <FullRow>
                            <TextField
                                fullWidth
                                multiline
                                minRows={4}
                                label={t("workersApp.jobs.form.description", "Describe the job")}
                                placeholder={t("workersApp.jobs.form.descriptionPlaceholder", "What must be done, how big it is, anything the worker should know before coming.")}
                                value={form.description}
                                onChange={(event) => set("description", event.target.value)}
                                error={Boolean(error("description"))}
                                helperText={error("description") || `${form.description.length} / 1500`}
                                slotProps={{ htmlInput: { maxLength: 1500 } }}
                            />
                        </FullRow>
                        <FullRow>
                            <FieldGroupTitle>{t("workersApp.jobs.form.voice", "Voice note (optional)")}</FieldGroupTitle>
                            {savedAudio && !audio ? (
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center", p: 1.5, borderRadius: 3, border: "1px solid", borderColor: "divider" }}>
                                    <MicRoundedIcon color="primary" />
                                    <Box component="audio" controls preload="none" src={getImageUrl(savedAudio.path)} sx={{ flex: 1, minWidth: 0, height: 40 }} />
                                    <IconButton color="error" onClick={() => setSavedAudio(null)} aria-label={t("workersApp.jobs.voice.remove", "Remove the voice note")}>
                                        <DeleteOutlineRoundedIcon />
                                    </IconButton>
                                </Stack>
                            ) : (
                                <VoiceRecorder value={audio} onChange={setAudio} />
                            )}
                            {error("audio") && <Typography variant="caption" color="error" className="Mui-error">{error("audio")}</Typography>}
                        </FullRow>
                    </FormGrid>
                </FormSection>

                {/* 2. Where */}
                <FormSection number={2} icon={<PlaceOutlinedIcon />} title={t("workersApp.jobs.form.whereTitle", "Where?")} subtitle={t("workersApp.jobs.form.whereSubtitle", "Workers see the city and neighborhood. The address is shown only to the worker you choose.")}>
                    <FormGrid columns={2}>
                        <Autocomplete
                            options={moroccanCities}
                            value={cityOf(form.city)}
                            onChange={(_, option) => set("city", option?.en || "")}
                            getOptionLabel={cityLabel}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} required label={t("workersApp.filters.city", "City")} error={Boolean(error("city"))} helperText={error("city")} />}
                        />
                        <TextField
                            label={t("workersApp.jobs.form.neighborhood", "Neighborhood (optional)")}
                            value={form.neighborhood}
                            onChange={(event) => set("neighborhood", event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 80 } }}
                        />
                        <TextField
                            label={t("workersApp.jobs.form.address", "Exact address (private, optional)")}
                            value={form.address}
                            onChange={(event) => set("address", event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 160 }, input: { startAdornment: <InputAdornment position="start"><LockOutlinedIcon fontSize="small" /></InputAdornment> } }}
                        />
                        <TextField
                            type="url"
                            label={t("workersApp.jobs.form.mapLink", "Google Maps location (private, optional)")}
                            value={form.mapLink}
                            onChange={(event) => set("mapLink", event.target.value)}
                            error={Boolean(error("mapLink"))}
                            helperText={error("mapLink")}
                            slotProps={{
                                input: {
                                    endAdornment: <MapLinkAdornment value={form.mapLink} onChange={(link) => set("mapLink", link)} searchHint={joinHint(form.address, form.neighborhood, form.city)} />,
                                },
                            }}
                        />
                    </FormGrid>
                </FormSection>

                {/* 3. When */}
                <FormSection number={3} icon={<EventOutlinedIcon />} title={t("workersApp.jobs.form.whenTitle", "When and how long?")}>
                    <Stack spacing={2.5}>
                        <Box>
                            <ChoiceChips
                                options={[
                                    { value: "date", label: t("workersApp.jobs.form.onDate", "On a date") },
                                    { value: "asap", label: t("workersApp.jobs.when.asap", "As soon as possible") },
                                    { value: "flexible", label: t("workersApp.jobs.when.flexible", "Flexible date") },
                                ]}
                                value={form.dateMode}
                                onChange={(value) => set("dateMode", value)}
                            />
                        </Box>
                        <FormGrid columns={2}>
                            {form.dateMode === "date" && (
                                <TextField
                                    type="date"
                                    required
                                    label={t("workersApp.jobs.form.date", "Day of the job")}
                                    value={form.date}
                                    onChange={(event) => set("date", event.target.value)}
                                    error={Boolean(error("date"))}
                                    helperText={error("date")}
                                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
                                />
                            )}
                            <TextField
                                type="number"
                                label={t("workersApp.jobs.form.workersNeeded", "Workers needed")}
                                value={form.workersNeeded}
                                onChange={(event) => set("workersNeeded", event.target.value)}
                                error={Boolean(error("workersNeeded"))}
                                helperText={error("workersNeeded")}
                                slotProps={{ htmlInput: { min: 1, max: 20 } }}
                            />
                        </FormGrid>
                        <Box>
                            <FieldGroupTitle>{t("workersApp.jobs.form.timeOfDay", "Time of day")}</FieldGroupTitle>
                            <ChoiceChips
                                options={["any", "morning", "afternoon", "evening", "night"].map((value) => ({ value, label: t(`workersApp.jobs.time.${value}`, value) }))}
                                value={form.timeOfDay}
                                onChange={(value) => set("timeOfDay", value)}
                            />
                        </Box>
                        <Box>
                            <FieldGroupTitle>{t("workersApp.jobs.form.duration", "How long?")}</FieldGroupTitle>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                                <ChoiceChips
                                    options={[
                                        { value: "hours", label: t("workersApp.jobs.duration.hours", "A few hours") },
                                        { value: "halfDay", label: t("workersApp.jobs.duration.halfDay", "Half a day") },
                                        { value: "day", label: t("workersApp.jobs.duration.day", "One day") },
                                        { value: "days", label: t("workersApp.jobs.duration.days", "Several days") },
                                    ]}
                                    value={form.duration}
                                    onChange={(value) => set("duration", value)}
                                />
                                {form.duration === "days" && (
                                    <TextField
                                        size="small"
                                        type="number"
                                        label={t("workersApp.jobs.form.days", "Number of days")}
                                        value={form.days}
                                        onChange={(event) => set("days", event.target.value)}
                                        error={Boolean(error("days"))}
                                        helperText={error("days")}
                                        slotProps={{ htmlInput: { min: 2, max: 60 } }}
                                        sx={{ maxWidth: 180 }}
                                    />
                                )}
                            </Stack>
                        </Box>
                    </Stack>
                </FormSection>

                {/* 4. Budget */}
                <FormSection number={4} icon={<PaymentsOutlinedIcon />} title={t("workersApp.jobs.form.budgetTitle", "Budget and materials")}>
                    <Stack spacing={2.5}>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                            <ChoiceChips
                                options={[
                                    { value: "quote", label: t("workersApp.jobs.form.budgetQuote", "Workers send their price") },
                                    { value: "day", label: t("workersApp.priceTypes.day", "Per day") },
                                    { value: "job", label: t("workersApp.jobs.form.budgetJobChip", "For the whole job") },
                                ]}
                                value={form.budgetType}
                                onChange={(value) => set("budgetType", value)}
                            />
                            {form.budgetType !== "quote" && (
                                <TextField
                                    size="small"
                                    type="number"
                                    label={amountLabel}
                                    value={form.budget}
                                    onChange={(event) => set("budget", event.target.value)}
                                    error={Boolean(error("budget"))}
                                    helperText={error("budget")}
                                    slotProps={{ htmlInput: { min: 1 }, input: { endAdornment: <InputAdornment position="end">MAD</InputAdornment> } }}
                                    sx={{ maxWidth: 260 }}
                                />
                            )}
                        </Stack>
                        <Box>
                            <FieldGroupTitle>{t("workersApp.form.materials", "Materials")}</FieldGroupTitle>
                            <ChoiceChips
                                options={[
                                    { value: "client", label: t("workersApp.jobs.materials.client", "I provide the materials") },
                                    { value: "worker", label: t("workersApp.jobs.materials.worker", "The worker brings the materials") },
                                    { value: "discuss", label: t("workersApp.jobs.materials.discussChip", "To discuss") },
                                ]}
                                value={form.materials}
                                onChange={(value) => set("materials", value)}
                            />
                        </Box>
                    </Stack>
                </FormSection>

                {/* 5. Files */}
                <FormSection number={5} icon={<AttachFileRoundedIcon />} title={t("workersApp.jobs.form.filesTitle", "Photos and documents (optional)")} subtitle={t("workersApp.jobs.form.filesSubtitle", "Photos help workers give a fair price. A PDF can be a plan or a list of works.")}>
                    <input ref={photoInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                    <input ref={pdfInput} type="file" hidden accept="application/pdf,.pdf" onChange={(event) => { choosePdf(event.target.files); event.target.value = ""; }} />
                    {photos.length < MAX_PHOTOS && (
                        <UploadDropzone
                            icon={<AddPhotoAlternateOutlinedIcon />}
                            title={t("workersApp.jobs.form.photosTitle", "Add photos of the job")}
                            hint={t("workersApp.form.workplacePhotosHint", "Up to {{max}} photos · JPG, PNG or WEBP · 5 MB max", { max: MAX_PHOTOS })}
                            buttonLabel={t("workersApp.form.browse", "Choose photos")}
                            onClick={() => photoInput.current?.click()}
                        />
                    )}
                    {photos.length > 0 && (
                        <Box sx={{ mt: 2 }}>
                            <ImagePreviewGrid
                                items={photoPreviews}
                                onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))}
                                countLabel={`${photos.length} / ${MAX_PHOTOS}`}
                                mainLabel={t("workersApp.form.mainPhoto", "Main")}
                                removeLabel={t("workersApp.form.removePhoto", "Remove")}
                            />
                        </Box>
                    )}
                    {error("photos") && <Typography variant="caption" color="error" className="Mui-error">{error("photos")}</Typography>}
                    <Box sx={{ mt: 2 }}>
                        {pdf || savedPdf ? (
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center", p: 1.5, borderRadius: 2, border: "1px solid", borderColor: "divider" }}>
                                <PictureAsPdfOutlinedIcon color="error" />
                                <Typography sx={{ flex: 1, minWidth: 0 }} noWrap>{pdf ? pdf.name : savedPdf.name || "PDF"}</Typography>
                                <IconButton
                                    onClick={() => {
                                        setPdf(null);
                                        setSavedPdf(null);
                                    }}
                                    aria-label={t("workersApp.form.removePhoto", "Remove")}
                                >
                                    <DeleteOutlineRoundedIcon />
                                </IconButton>
                            </Stack>
                        ) : (
                            <Button variant="outlined" startIcon={<PictureAsPdfOutlinedIcon />} onClick={() => pdfInput.current?.click()}>
                                {t("workersApp.jobs.form.addPdf", "Attach a PDF")}
                            </Button>
                        )}
                        {error("document") && <Typography variant="caption" color="error" className="Mui-error" sx={{ display: "block" }}>{error("document")}</Typography>}
                    </Box>
                </FormSection>

                <FormSubmitBar
                    loading={saving}
                    disabled={!canPublish}
                    title={isEdit ? t("workersApp.form.saveTitle", "Save your changes") : t("workersApp.jobs.form.submitTitle", "Ready to send?")}
                    subtitle={
                        isEdit
                            ? t("workersApp.jobs.form.editSubtitle", "Workers who already answered are told that the request changed.")
                            : t("workersApp.jobs.form.submitSubtitle", "Matching workers are notified now. Your number stays private until you choose a worker.")
                    }
                    submitLabel={isEdit ? t("workersApp.form.save", "Save changes") : t("workersApp.jobs.form.submit", "Send to workers")}
                    loadingLabel={t("workersApp.form.saving", "Saving...")}
                    submitIcon={<SendRoundedIcon />}
                    onCancel={() => goBack()}
                />
            </Box>

            <Snackbar open={Boolean(toast)} autoHideDuration={5000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "top", horizontal: "right" }}>
                {toast ? (
                    <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)}>
                        {toast.message}
                    </Alert>
                ) : (
                    <span />
                )}
            </Snackbar>
        </FormPage>
    );
}
