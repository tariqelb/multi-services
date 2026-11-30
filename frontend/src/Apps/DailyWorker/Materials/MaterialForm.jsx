// src/Apps/DailyWorker/Materials/MaterialForm.jsx
//
// /daily-worker/materials/new       publish material (anyone signed in)
// /daily-worker/materials/:id/edit  edit my listing
//
// What it is (category, condition, photos), sale and / or rent prices,
// quantity, delivery, and where. The address and map link stay private:
// they are shown only to buyers whose request is accepted.

import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, FormControlLabel, InputAdornment, Snackbar, Stack, Switch, TextField } from "@mui/material";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import PublishRoundedIcon from "@mui/icons-material/PublishRounded";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import getImageUrl from "../../../utils/getImageUrl";
import { useGoBack, useReturnAfterSave } from "../../../Components/navigation/navHistory";
import MapLinkAdornment from "../../../Components/MapPicker/MapLinkAdornment";
import { joinHint } from "../../../Components/MapPicker/mapLinkUtils";
import { ChoiceChips, FieldGroupTitle, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import { conditionLabel, langOf, unitLabel, unitsPlural, useMaterialOptions } from "./materialFormat";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE = 5 * 1024 * 1024;

const initialForm = () => ({
    title: "",
    description: "",
    category: "",
    customCategory: "",
    brand: "",
    model: "",
    condition: "",
    quantity: "1",
    priceFor: "unit",
    forSale: { enabled: true, price: "", negotiable: false },
    forRent: { enabled: false, price: "", unit: "day", deposit: "", minDuration: "1" },
    delivery: { mode: "pickup", fee: "", note: "" },
    city: "",
    neighborhood: "",
    address: "",
    mapLink: "",
});

const toForm = (material) => ({
    title: material.title,
    description: material.description || "",
    category: material.category,
    customCategory: material.customCategory || "",
    brand: material.brand || "",
    model: material.model || "",
    condition: material.condition,
    quantity: String(material.quantity || 1),
    priceFor: material.priceFor || "unit",
    forSale: { enabled: material.forSale.enabled, price: material.forSale.price != null ? String(material.forSale.price) : "", negotiable: material.forSale.negotiable },
    forRent: {
        enabled: material.forRent.enabled,
        price: material.forRent.price != null ? String(material.forRent.price) : "",
        unit: material.forRent.unit || "day",
        deposit: material.forRent.deposit != null ? String(material.forRent.deposit) : "",
        minDuration: String(material.forRent.minDuration || 1),
    },
    delivery: { mode: material.delivery.mode, fee: material.delivery.fee != null ? String(material.delivery.fee) : "", note: material.delivery.note || "" },
    city: material.city,
    neighborhood: material.neighborhood || "",
    address: material.address || "",
    mapLink: material.mapLink || "",
});

const mad = { input: { endAdornment: <InputAdornment position="end">MAD</InputAdornment> }, htmlInput: { min: 0, inputMode: "numeric" } };

export default function MaterialForm() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = Boolean(id);
    const goBack = useGoBack(isEdit ? `/daily-worker/materials/${id}` : "/daily-worker/materials");
    const returnAfterSave = useReturnAfterSave();
    const { options, loading: optionsLoading } = useMaterialOptions();
    const maxPhotos = options?.limits?.maxPhotos || 8;

    const [form, setForm] = useState(initialForm);
    // photos: { key, file } (new) or { key, path } (saved, edit mode)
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
            .get(`/workers/materials/${id}`)
            .then(({ data }) => {
                if (cancelled) return;
                if (data.role !== "owner") throw new Error(t("workersApp.materials.form.notYours", "You can only edit your own listings."));
                setForm(toForm(data.material));
                setPhotos((data.material.images || []).map((image) => ({ key: image.path, path: image.path })));
            })
            .catch((error) => !cancelled && setLoadError(error.response?.data?.message || error.message))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [id, isEdit, t]);

    // Your number is shared with the buyers you accept: it must be verified.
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
    const setIn = (group, field, value) => setForm((current) => ({ ...current, [group]: { ...current[group], [field]: value } }));
    const error = (field) => errors[field] || "";

    const categoryOptions = useMemo(() => (options?.categories || []).map((category) => ({ id: category.id, label: category.labels[lang] || category.labels.en })), [options, lang]);
    const categoryValue = categoryOptions.find((option) => option.id === form.category) || null;
    const cityOf = (name) => moroccanCities.find((city) => city.en === name) || null;
    const several = Number(form.quantity) > 1;

    const photoPreviews = useMemo(
        () => photos.map((photo) => ({ key: photo.key, src: photo.file ? URL.createObjectURL(photo.file) : getImageUrl(photo.path), alt: "", local: Boolean(photo.file) })),
        [photos]
    );
    useEffect(() => () => photoPreviews.forEach((item) => item.local && URL.revokeObjectURL(item.src)), [photoPreviews]);

    const addPhotos = (fileList) => {
        const files = [...(fileList || [])];
        const ok = files.filter((file) => PHOTO_TYPES.includes(file.type) && file.size <= MAX_FILE);
        if (ok.length < files.length) setToast({ severity: "warning", message: t("workersApp.form.photoRejected", "Some photos were skipped: JPG, PNG or WEBP up to 5 MB.") });
        setPhotos((current) => [...current, ...ok.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))].slice(0, maxPhotos));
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
                await axiosInstance.patch(`/workers/materials/${id}`, payload);
                returnAfterSave(`/daily-worker/materials/${id}`, { updated: true });
            } else {
                const { data } = await axiosInstance.post("/workers/materials", payload);
                navigate(`/daily-worker/materials/${data.material.id}`, { replace: true, state: { posted: true } });
            }
        } catch (requestError) {
            const response = requestError.response?.data || {};
            setErrors(response.errors || {});
            setToast({ severity: "error", message: response.message || t("workersApp.materials.form.error", "Unable to publish your material.") });
            setTimeout(() => document.querySelector(".Mui-error, .material-photos-error")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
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

    return (
        <FormPage>
            <FormPageHeader
                icon={isEdit ? <EditNoteRoundedIcon /> : <HandymanOutlinedIcon />}
                badge={isEdit ? t("workersApp.form.editBadge", "Edit") : t("workersApp.materials.form.badge", "Material market")}
                title={isEdit ? t("workersApp.materials.form.editTitle", "Edit your listing") : t("workersApp.materials.form.title", "Sell or rent out your material")}
                subtitle={t("workersApp.materials.form.subtitle", "Tools, machines, scaffolding, leftover materials… new or used. Buyers send you a request; your number is shared only with those you accept.")}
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
                    {t("workersApp.materials.form.verifyContact", "Verify your phone or WhatsApp number in Settings first: it is shared with the buyers you accept.")}
                </Alert>
            )}

            <Box component="form" onSubmit={submit} noValidate sx={{ display: "grid", gap: { xs: 2.5, md: 3 } }}>
                {/* 1. What */}
                <FormSection number={1} icon={<HandymanOutlinedIcon />} title={t("workersApp.materials.form.whatTitle", "What are you offering?")} subtitle={t("workersApp.materials.form.whatSubtitle", "A clear title and good photos sell faster.")}>
                    <FormGrid columns={2}>
                        <FullRow>
                            <TextField
                                fullWidth
                                required
                                label={t("workersApp.materials.form.titleField", "Title")}
                                placeholder={t("workersApp.materials.form.titlePlaceholder", "e.g. Bosch hammer drill GBH 2-26 with case")}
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
                            <TextField
                                required
                                label={t("workersApp.materials.form.customCategory", "What is it?")}
                                value={form.customCategory}
                                onChange={(event) => set("customCategory", event.target.value)}
                                error={Boolean(error("customCategory"))}
                                helperText={error("customCategory")}
                                slotProps={{ htmlInput: { maxLength: 60 } }}
                            />
                        ) : (
                            <Box sx={{ display: { xs: "none", md: "block" } }} />
                        )}
                        <TextField label={t("workersApp.materials.form.brand", "Brand (optional)")} value={form.brand} onChange={(event) => set("brand", event.target.value)} slotProps={{ htmlInput: { maxLength: 40 } }} />
                        <TextField label={t("workersApp.materials.form.model", "Model (optional)")} value={form.model} onChange={(event) => set("model", event.target.value)} slotProps={{ htmlInput: { maxLength: 40 } }} />
                        <FullRow>
                            <FieldGroupTitle>{t("workersApp.materials.form.condition", "Condition")} *</FieldGroupTitle>
                            <ChoiceChips
                                size="small"
                                value={form.condition}
                                onChange={(value) => set("condition", value)}
                                options={["new", "likeNew", "good", "fair", "forParts"].map((value) => ({ value, label: conditionLabel(t, value) }))}
                            />
                            {error("condition") && <Alert severity="error" sx={{ mt: 1, py: 0 }}>{error("condition")}</Alert>}
                        </FullRow>
                        <FullRow>
                            <TextField
                                fullWidth
                                multiline
                                minRows={3}
                                label={t("workersApp.materials.form.description", "Description (optional)")}
                                placeholder={t("workersApp.materials.form.descriptionPlaceholder", "What is included, how long it was used, defects, why you sell…")}
                                value={form.description}
                                onChange={(event) => set("description", event.target.value)}
                                error={Boolean(error("description"))}
                                helperText={error("description") || `${form.description.length} / 2000`}
                                slotProps={{ htmlInput: { maxLength: 2000 } }}
                            />
                        </FullRow>
                    </FormGrid>
                </FormSection>

                {/* 2. Photos */}
                <FormSection number={2} icon={<AddPhotoAlternateOutlinedIcon />} title={t("workersApp.materials.form.photosTitle", "Photos")} subtitle={t("workersApp.materials.form.photosSubtitle", "At least one photo. The first one is shown on the card.")}>
                    <input ref={photoInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                    {photos.length < maxPhotos && (
                        <UploadDropzone
                            icon={<AddPhotoAlternateOutlinedIcon />}
                            title={t("workersApp.materials.form.addPhotos", "Add photos of the material")}
                            hint={t("workersApp.form.workplacePhotosHint", "Up to {{max}} photos · JPG, PNG or WEBP · 5 MB max", { max: maxPhotos })}
                            buttonLabel={t("workersApp.form.browse", "Choose photos")}
                            onClick={() => photoInput.current?.click()}
                        />
                    )}
                    {error("images") && (
                        <Alert className="material-photos-error" severity="error" sx={{ mt: 1.5 }}>
                            {error("images")}
                        </Alert>
                    )}
                    {photos.length > 0 && (
                        <Box sx={{ mt: 2 }}>
                            <ImagePreviewGrid
                                items={photoPreviews}
                                onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))}
                                countLabel={`${photos.length} / ${maxPhotos}`}
                                mainLabel={t("workersApp.form.mainPhoto", "Main")}
                                removeLabel={t("workersApp.form.removePhoto", "Remove")}
                            />
                        </Box>
                    )}
                </FormSection>

                {/* 3. Prices */}
                <FormSection number={3} icon={<SellOutlinedIcon />} title={t("workersApp.materials.form.priceTitle", "Sale, rent, or both")} subtitle={t("workersApp.materials.form.priceSubtitle", "Turn on what you offer. One listing can be for sale and for rent.")}>
                    <FormGrid columns={2}>
                        <TextField
                            type="number"
                            label={t("workersApp.materials.form.quantity", "Quantity available")}
                            value={form.quantity}
                            onChange={(event) => set("quantity", event.target.value)}
                            error={Boolean(error("quantity"))}
                            helperText={error("quantity") || t("workersApp.materials.form.quantityHelp", "e.g. 20 scaffolding frames, 15 m² of tiles")}
                            slotProps={{ htmlInput: { min: 1, max: 10000 } }}
                        />
                        {several ? (
                            <Box>
                                <FieldGroupTitle>{t("workersApp.materials.form.priceFor", "The price is")}</FieldGroupTitle>
                                <ChoiceChips
                                    size="small"
                                    value={form.priceFor}
                                    onChange={(value) => set("priceFor", value)}
                                    options={[
                                        { value: "unit", label: t("workersApp.materials.form.perUnit", "For each one") },
                                        { value: "lot", label: t("workersApp.materials.form.perLot", "For the whole lot") },
                                    ]}
                                />
                            </Box>
                        ) : (
                            <Box sx={{ display: { xs: "none", md: "block" } }} />
                        )}

                        {error("mode") && (
                            <FullRow>
                                <Alert severity="error">{error("mode")}</Alert>
                            </FullRow>
                        )}

                        <FullRow>
                            <FormControlLabel control={<Switch checked={form.forSale.enabled} onChange={(event) => setIn("forSale", "enabled", event.target.checked)} />} label={t("workersApp.materials.form.sell", "For sale")} sx={{ "& .MuiFormControlLabel-label": { fontWeight: 700 } }} />
                        </FullRow>
                        {form.forSale.enabled && (
                            <>
                                <TextField
                                    type="number"
                                    required
                                    label={several && form.priceFor === "lot" ? t("workersApp.materials.form.salePriceLot", "Price of the lot") : t("workersApp.materials.form.salePrice", "Sale price")}
                                    value={form.forSale.price}
                                    onChange={(event) => setIn("forSale", "price", event.target.value)}
                                    error={Boolean(error("forSale.price"))}
                                    helperText={error("forSale.price")}
                                    slotProps={mad}
                                />
                                <FormControlLabel control={<Switch checked={form.forSale.negotiable} onChange={(event) => setIn("forSale", "negotiable", event.target.checked)} />} label={t("workersApp.materials.form.negotiable", "Price negotiable")} />
                            </>
                        )}

                        <FullRow>
                            <FormControlLabel control={<Switch checked={form.forRent.enabled} onChange={(event) => setIn("forRent", "enabled", event.target.checked)} />} label={t("workersApp.materials.form.rent", "For rent")} sx={{ "& .MuiFormControlLabel-label": { fontWeight: 700 } }} />
                        </FullRow>
                        {form.forRent.enabled && (
                            <>
                                <TextField
                                    type="number"
                                    required
                                    label={t("workersApp.materials.form.rentPrice", "Rent price")}
                                    value={form.forRent.price}
                                    onChange={(event) => setIn("forRent", "price", event.target.value)}
                                    error={Boolean(error("forRent.price"))}
                                    helperText={error("forRent.price")}
                                    slotProps={mad}
                                />
                                <Box>
                                    <FieldGroupTitle>{t("workersApp.materials.form.rentUnit", "Per")}</FieldGroupTitle>
                                    <ChoiceChips size="small" value={form.forRent.unit} onChange={(value) => setIn("forRent", "unit", value)} options={["hour", "day", "week", "month"].map((value) => ({ value, label: unitLabel(t, value) }))} />
                                </Box>
                                <TextField
                                    type="number"
                                    label={t("workersApp.materials.form.deposit", "Deposit (optional)")}
                                    value={form.forRent.deposit}
                                    onChange={(event) => setIn("forRent", "deposit", event.target.value)}
                                    error={Boolean(error("forRent.deposit"))}
                                    helperText={error("forRent.deposit") || t("workersApp.materials.form.depositHelp", "Given back when the material returns in good condition.")}
                                    slotProps={mad}
                                />
                                <TextField
                                    type="number"
                                    label={t("workersApp.materials.form.minDuration", "Minimum rental ({{units}})", { units: unitsPlural(t, form.forRent.unit) })}
                                    value={form.forRent.minDuration}
                                    onChange={(event) => setIn("forRent", "minDuration", event.target.value)}
                                    error={Boolean(error("forRent.minDuration"))}
                                    helperText={error("forRent.minDuration")}
                                    slotProps={{ htmlInput: { min: 1, max: 365 } }}
                                />
                            </>
                        )}
                    </FormGrid>
                </FormSection>

                {/* 4. Delivery */}
                <FormSection number={4} icon={<LocalShippingOutlinedIcon />} title={t("workersApp.materials.form.deliveryTitle", "Delivery")}>
                    <FormGrid columns={2}>
                        <FullRow>
                            <ChoiceChips
                                size="small"
                                value={form.delivery.mode}
                                onChange={(value) => setIn("delivery", "mode", value)}
                                options={[
                                    { value: "pickup", label: t("workersApp.materials.delivery.pickup", "Pickup only") },
                                    { value: "free", label: t("workersApp.materials.delivery.freeShort", "I deliver for free") },
                                    { value: "fee", label: t("workersApp.materials.delivery.feeShort", "I deliver for a fee") },
                                    { value: "distance", label: t("workersApp.materials.delivery.distanceShort", "Price by distance") },
                                ]}
                            />
                        </FullRow>
                        {form.delivery.mode === "fee" && (
                            <TextField
                                type="number"
                                required
                                label={t("workersApp.materials.form.deliveryFee", "Delivery fee")}
                                value={form.delivery.fee}
                                onChange={(event) => setIn("delivery", "fee", event.target.value)}
                                error={Boolean(error("delivery.fee"))}
                                helperText={error("delivery.fee")}
                                slotProps={mad}
                            />
                        )}
                        {form.delivery.mode !== "pickup" && (
                            <TextField
                                label={t("workersApp.materials.form.deliveryNote", "Where do you deliver? (optional)")}
                                placeholder={t("workersApp.materials.form.deliveryNotePlaceholder", "e.g. Agadir, Inezgane, Aït Melloul")}
                                value={form.delivery.note}
                                onChange={(event) => setIn("delivery", "note", event.target.value)}
                                slotProps={{ htmlInput: { maxLength: 120 } }}
                            />
                        )}
                    </FormGrid>
                </FormSection>

                {/* 5. Where */}
                <FormSection number={5} icon={<PlaceOutlinedIcon />} title={t("workersApp.materials.form.whereTitle", "Where is it?")} subtitle={t("workersApp.materials.form.whereSubtitle", "Everyone sees the city and neighborhood. The address is shown only to the buyers you accept.")}>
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
                        <TextField
                            label={t("workersApp.jobs.form.address", "Exact address (private, optional)")}
                            value={form.address}
                            onChange={(event) => set("address", event.target.value)}
                            slotProps={{ htmlInput: { maxLength: 200 }, input: { startAdornment: <InputAdornment position="start"><LockOutlinedIcon fontSize="small" /></InputAdornment> } }}
                        />
                        <TextField
                            type="url"
                            label={t("workersApp.jobs.form.mapLink", "Google Maps location (private, optional)")}
                            value={form.mapLink}
                            onChange={(event) => set("mapLink", event.target.value)}
                            error={Boolean(error("mapLink"))}
                            helperText={error("mapLink")}
                            slotProps={{ input: { endAdornment: <MapLinkAdornment value={form.mapLink} onChange={(link) => set("mapLink", link)} searchHint={joinHint(form.address, form.neighborhood, form.city)} /> } }}
                        />
                    </FormGrid>
                </FormSection>

                <FormSubmitBar
                    loading={saving}
                    disabled={!canPublish}
                    title={isEdit ? t("workersApp.form.saveTitle", "Save your changes") : t("workersApp.materials.form.submitTitle", "Ready to publish?")}
                    subtitle={t("workersApp.materials.form.submitSubtitle", "Your number stays private until you accept a request.")}
                    submitLabel={isEdit ? t("workersApp.form.save", "Save changes") : t("workersApp.materials.form.submit", "Publish")}
                    loadingLabel={t("workersApp.form.saving", "Saving...")}
                    submitIcon={<PublishRoundedIcon />}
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
