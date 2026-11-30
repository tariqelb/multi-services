// src/Apps/DailyWorker/Materials/WantedForm.jsx
//
// /daily-worker/materials/wanted/new       post a wanted ad
// /daily-worker/materials/wanted/:id/edit  edit my ad
//
// What I'm looking for, to buy or rent, accepted conditions, budget, when
// (rent), where. Owners of matching material in my city are notified and
// send offers; my number is shared only with the offer I accept.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, FormControlLabel, InputAdornment, Snackbar, Stack, Switch, TextField } from "@mui/material";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import SendRoundedIcon from "@mui/icons-material/SendRounded";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import getImageUrl from "../../../utils/getImageUrl";
import { useGoBack, useReturnAfterSave } from "../../../Components/navigation/navHistory";
import { ChoiceChips, FieldGroupTitle, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import { conditionLabel, langOf, unitsPlural, useMaterialOptions, wantedKindLabel } from "./materialFormat";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE = 5 * 1024 * 1024;
const MAX_PHOTOS = 3;
const today = () => new Date().toISOString().slice(0, 10);

const initialForm = () => ({
    title: "",
    description: "",
    category: "",
    customCategory: "",
    kind: "buy",
    conditions: [],
    quantity: "1",
    budget: "",
    neededFrom: "",
    duration: "",
    durationUnit: "day",
    delivery: false,
    city: "",
    neighborhood: "",
});

const toForm = (wanted) => ({
    title: wanted.title,
    description: wanted.description || "",
    category: wanted.category,
    customCategory: wanted.customCategory || "",
    kind: wanted.kind,
    conditions: wanted.conditions || [],
    quantity: String(wanted.quantity || 1),
    budget: wanted.budget != null ? String(wanted.budget) : "",
    neededFrom: wanted.neededFrom ? String(wanted.neededFrom).slice(0, 10) : "",
    duration: wanted.duration ? String(wanted.duration) : "",
    durationUnit: wanted.durationUnit || "day",
    delivery: Boolean(wanted.delivery),
    city: wanted.city,
    neighborhood: wanted.neighborhood || "",
});

export default function WantedForm() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = Boolean(id);
    const goBack = useGoBack(isEdit ? `/daily-worker/materials/wanted/${id}` : "/daily-worker/materials/wanted");
    const returnAfterSave = useReturnAfterSave();
    const { options, loading: optionsLoading } = useMaterialOptions();

    const [form, setForm] = useState(initialForm);
    const [photos, setPhotos] = useState([]);
    const [loading, setLoading] = useState(isEdit);
    const [loadError, setLoadError] = useState("");
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState(null);
    const [canPublish, setCanPublish] = useState(true);
    const photoInput = useRef(null);

    useEffect(() => {
        if (!isEdit) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/workers/materials/wanted/${id}`)
            .then(({ data }) => {
                if (cancelled) return;
                if (data.role !== "owner") throw new Error(t("workersApp.materials.wanted.notYours", "You can only edit your own ads."));
                setForm(toForm(data.wanted));
                setPhotos((data.wanted.images || []).map((image) => ({ key: image.path, path: image.path })));
            })
            .catch((error) => !cancelled && setLoadError(error.response?.data?.message || error.message))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [id, isEdit, t]);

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
    const categoryOptions = useMemo(() => (options?.categories || []).map((category) => ({ id: category.id, label: category.labels[lang] || category.labels.en })), [options, lang]);
    const categoryValue = categoryOptions.find((option) => option.id === form.category) || null;
    const cityOf = (name) => moroccanCities.find((city) => city.en === name) || null;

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

    const submit = async (event) => {
        event?.preventDefault();
        setSaving(true);
        setErrors({});
        try {
            const payload = new FormData();
            const keepImages = photos.filter((photo) => photo.path).map((photo) => photo.path);
            payload.append("data", JSON.stringify(isEdit ? { ...form, keepImages } : form));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("images", photo.file));
            if (isEdit) {
                await axiosInstance.patch(`/workers/materials/wanted/${id}`, payload);
                returnAfterSave(`/daily-worker/materials/wanted/${id}`, { updated: true });
            } else {
                const { data } = await axiosInstance.post("/workers/materials/wanted", payload);
                navigate(`/daily-worker/materials/wanted/${data.wanted.id}`, { replace: true, state: { posted: true } });
            }
        } catch (requestError) {
            const response = requestError.response?.data || {};
            setErrors(response.errors || {});
            setToast({ severity: "error", message: response.message || t("workersApp.materials.wanted.formError", "Unable to post your ad.") });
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

    const renting = form.kind !== "buy";

    return (
        <FormPage>
            <FormPageHeader
                icon={isEdit ? <EditNoteRoundedIcon /> : <PersonSearchOutlinedIcon />}
                badge={isEdit ? t("workersApp.form.editBadge", "Edit") : t("workersApp.materials.form.badge", "Material market")}
                title={isEdit ? t("workersApp.materials.wanted.editTitle", "Edit your wanted ad") : t("workersApp.materials.wanted.formTitle", "Looking for material?")}
                subtitle={t("workersApp.materials.wanted.formSubtitle", "Say what you need: people who have it near you are notified and send you offers. Your number is shared only with the offer you accept.")}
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
                    {t("workersApp.materials.wanted.verifyContact", "Verify your phone or WhatsApp number in Settings first: it is shared with the owner whose offer you accept.")}
                </Alert>
            )}

            <Box component="form" onSubmit={submit} noValidate sx={{ display: "grid", gap: { xs: 2.5, md: 3 } }}>
                <FormSection number={1} icon={<PersonSearchOutlinedIcon />} title={t("workersApp.materials.wanted.whatTitle", "What are you looking for?")}>
                    <FormGrid columns={2}>
                        <FullRow>
                            <TextField
                                fullWidth
                                required
                                label={t("workersApp.materials.form.titleField", "Title")}
                                placeholder={t("workersApp.materials.wanted.titlePlaceholder", "e.g. Concrete mixer 350 L for 3 days")}
                                value={form.title}
                                onChange={(event) => set("title", event.target.value)}
                                error={Boolean(error("title"))}
                                helperText={error("title")}
                                slotProps={{ htmlInput: { maxLength: 80 } }}
                            />
                        </FullRow>
                        <Autocomplete
                            options={categoryOptions}
                            value={categoryValue}
                            onChange={(_, option) => set("category", option?.id || "")}
                            getOptionLabel={(option) => option.label}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            renderInput={(props) => <TextField {...props} required label={t("workersApp.materials.form.category", "Category")} error={Boolean(error("category"))} helperText={error("category")} />}
                        />
                        {form.category === "other" ? (
                            <TextField required label={t("workersApp.materials.form.customCategory", "What is it?")} value={form.customCategory} onChange={(event) => set("customCategory", event.target.value)} error={Boolean(error("customCategory"))} helperText={error("customCategory")} slotProps={{ htmlInput: { maxLength: 60 } }} />
                        ) : (
                            <TextField
                                type="number"
                                label={t("workersApp.materials.wanted.quantity", "How many?")}
                                value={form.quantity}
                                onChange={(event) => set("quantity", event.target.value)}
                                error={Boolean(error("quantity"))}
                                helperText={error("quantity")}
                                slotProps={{ htmlInput: { min: 1, max: 10000 } }}
                            />
                        )}
                        <FullRow>
                            <FieldGroupTitle>{t("workersApp.materials.wanted.kindTitle", "I want to")} *</FieldGroupTitle>
                            <ChoiceChips size="small" value={form.kind} onChange={(value) => set("kind", value)} options={["buy", "rent", "either"].map((value) => ({ value, label: wantedKindLabel(t, value) }))} />
                        </FullRow>
                        <FullRow>
                            <FieldGroupTitle>{t("workersApp.materials.wanted.conditions", "Condition accepted (none = any)")}</FieldGroupTitle>
                            <ChoiceChips
                                size="small"
                                multiple
                                value={form.conditions}
                                onChange={(value) => set("conditions", value)}
                                options={["new", "likeNew", "good", "fair", "forParts"].map((value) => ({ value, label: conditionLabel(t, value) }))}
                            />
                        </FullRow>
                        <FullRow>
                            <TextField
                                fullWidth
                                multiline
                                minRows={3}
                                label={t("workersApp.materials.form.description", "Description (optional)")}
                                placeholder={t("workersApp.materials.wanted.descriptionPlaceholder", "Brand, power, size, what you need it for…")}
                                value={form.description}
                                onChange={(event) => set("description", event.target.value)}
                                error={Boolean(error("description"))}
                                helperText={error("description") || `${form.description.length} / 1000`}
                                slotProps={{ htmlInput: { maxLength: 1000 } }}
                            />
                        </FullRow>
                    </FormGrid>
                </FormSection>

                <FormSection number={2} icon={<PaymentsOutlinedIcon />} title={t("workersApp.materials.wanted.budgetTitle", "Budget and dates")}>
                    <FormGrid columns={2}>
                        <TextField
                            type="number"
                            label={t("workersApp.materials.wanted.budgetField", "Maximum budget (optional)")}
                            value={form.budget}
                            onChange={(event) => set("budget", event.target.value)}
                            error={Boolean(error("budget"))}
                            helperText={error("budget") || (renting ? t("workersApp.materials.wanted.budgetRentHelp", "For the whole rental, or per day: say it in the description.") : "")}
                            slotProps={{ input: { endAdornment: <InputAdornment position="end">MAD</InputAdornment> }, htmlInput: { min: 0 } }}
                        />
                        <FormControlLabel control={<Switch checked={form.delivery} onChange={(event) => set("delivery", event.target.checked)} />} label={t("workersApp.materials.wanted.needDelivery", "I need delivery")} />
                        {renting && (
                            <>
                                <TextField
                                    type="date"
                                    label={t("workersApp.materials.wanted.neededFrom", "Needed from (optional)")}
                                    value={form.neededFrom}
                                    onChange={(event) => set("neededFrom", event.target.value)}
                                    error={Boolean(error("neededFrom"))}
                                    helperText={error("neededFrom")}
                                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
                                />
                                <Stack direction="row" spacing={1}>
                                    <TextField
                                        type="number"
                                        label={t("workersApp.materials.wanted.duration", "For how long? (optional)")}
                                        value={form.duration}
                                        onChange={(event) => set("duration", event.target.value)}
                                        error={Boolean(error("duration"))}
                                        helperText={error("duration")}
                                        slotProps={{ htmlInput: { min: 1, max: 365 } }}
                                        sx={{ flex: 1 }}
                                    />
                                    <TextField select label={t("workersApp.materials.form.rentUnit", "Per")} value={form.durationUnit} onChange={(event) => set("durationUnit", event.target.value)} sx={{ width: 140 }} slotProps={{ select: { native: true } }}>
                                        {["hour", "day", "week", "month"].map((unit) => (
                                            <option key={unit} value={unit}>
                                                {unitsPlural(t, unit)}
                                            </option>
                                        ))}
                                    </TextField>
                                </Stack>
                            </>
                        )}
                    </FormGrid>
                </FormSection>

                <FormSection number={3} icon={<PlaceOutlinedIcon />} title={t("workersApp.materials.wanted.whereTitle", "Where?")} subtitle={t("workersApp.materials.wanted.whereSubtitle", "People who have this material in your city are notified.")}>
                    <FormGrid columns={2}>
                        <Autocomplete
                            options={moroccanCities}
                            value={cityOf(form.city)}
                            onChange={(_, option) => set("city", option?.en || "")}
                            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} required label={t("workersApp.filters.city", "City")} error={Boolean(error("city"))} helperText={error("city")} />}
                        />
                        <TextField label={t("workersApp.jobs.form.neighborhood", "Neighborhood (optional)")} value={form.neighborhood} onChange={(event) => set("neighborhood", event.target.value)} slotProps={{ htmlInput: { maxLength: 80 } }} />
                    </FormGrid>
                </FormSection>

                <FormSection number={4} icon={<AddPhotoAlternateOutlinedIcon />} title={t("workersApp.materials.wanted.photosTitle", "Example photo (optional)")} subtitle={t("workersApp.materials.wanted.photosSubtitle", "A photo of what you need helps owners recognize it.")}>
                    <input ref={photoInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                    {photos.length < MAX_PHOTOS && (
                        <UploadDropzone
                            icon={<AddPhotoAlternateOutlinedIcon />}
                            title={t("workersApp.materials.wanted.addPhotos", "Add a photo")}
                            hint={t("workersApp.form.workplacePhotosHint", "Up to {{max}} photos · JPG, PNG or WEBP · 5 MB max", { max: MAX_PHOTOS })}
                            buttonLabel={t("workersApp.form.browse", "Choose photos")}
                            onClick={() => photoInput.current?.click()}
                        />
                    )}
                    {error("images") && <Alert severity="error" sx={{ mt: 1.5 }}>{error("images")}</Alert>}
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
                </FormSection>

                <FormSubmitBar
                    loading={saving}
                    disabled={!canPublish}
                    title={isEdit ? t("workersApp.form.saveTitle", "Save your changes") : t("workersApp.materials.wanted.submitTitle", "Ready to post?")}
                    subtitle={t("workersApp.materials.wanted.submitSubtitle", "Open for 30 days. Your number stays private until you accept an offer.")}
                    submitLabel={isEdit ? t("workersApp.form.save", "Save changes") : t("workersApp.materials.wanted.submit", "Post my ad")}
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

