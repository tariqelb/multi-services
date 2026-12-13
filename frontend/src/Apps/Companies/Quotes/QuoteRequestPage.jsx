// src/Apps/Companies/Quotes/QuoteRequestPage.jsx
//
// /services-companies/quote — describe a job once: the kind of service,
// what, where, when, a budget and photos. It goes to every matching company
// of the city, or only to the company it was opened from
// (?company=<id>&service=<title>); the companies answer with a quote.
// API: POST /api/company/quotes (multipart "data" + "images")

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, FormControlLabel, InputAdornment, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import RequestQuoteRoundedIcon from "@mui/icons-material/RequestQuoteRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";

import axiosInstance from "../../../api/axiosInstance";
import PlaceField from "../../../Components/Places/PlaceField";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import CompanyLogo from "../Components/CompanyLogo";
import { CATEGORIES, COLOR, categoryLabel, moroccoDay } from "../companyFormat";

const MAX_PHOTOS = 4;

export default function QuoteRequestPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const companyId = params.get("company") || "";
    const fileInput = useRef(null);
    const [company, setCompany] = useState(null);
    const [toAll, setToAll] = useState(!companyId);
    const [category, setCategory] = useState(params.get("category") || "");
    const [title, setTitle] = useState(params.get("service") || "");
    const [description, setDescription] = useState("");
    const [place, setPlace] = useState({ city: "", address: "", lat: null, lng: null });
    const [when, setWhen] = useState("flexible");
    const [date, setDate] = useState(moroccoDay(3));
    const [budget, setBudget] = useState("");
    const [photos, setPhotos] = useState([]);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!companyId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/company/companies/${companyId}`)
            .then(({ data }) => {
                if (cancelled) return;
                setCompany(data.company);
                setCategory((current) => current || data.company.category);
                setPlace((current) => (current.city ? current : { ...current, city: data.company.baseCity }));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [companyId]);

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const payload = new FormData();
            payload.append(
                "data",
                JSON.stringify({ category, title, description, ...place, when, date: when === "date" ? date : null, budget: budget === "" ? null : budget, companyIds: company && !toAll ? [company.id] : [] })
            );
            photos.forEach((photo) => payload.append("images", photo.file));
            const { data } = await axiosInstance.post("/company/quotes", payload);
            navigate(`/services-companies/quotes/${data.requestId}`, { state: { reached: data.reached } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("companyApp.quote.failed", "Unable to post your request."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    return (
        <FormPage>
            <FormPageHeader
                icon={<RequestQuoteRoundedIcon />}
                badge={t("companyApp.banner.badge", "Services & Companies")}
                title={company && !toAll ? t("companyApp.quote.titleDirect", "Ask {{name}} for a quote", { name: company.name }) : t("companyApp.quote.title", "Ask for quotes")}
                subtitle={t("companyApp.quote.subtitle", "Describe your need once. Companies answer with their price, what is included and when they can start; you compare and choose, or not.")}
            />
            {company && (
                <Box sx={{ p: 2, mb: 2, borderRadius: "14px", border: "1px solid", borderColor: "divider", bgcolor: "tint.F5F3FF" }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <CompanyLogo company={company} size={44} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 800 }} noWrap>{company.name}</Typography>
                            <Typography variant="body2" sx={{ color: COLOR }}>{categoryLabel(t, company.category)}</Typography>
                        </Box>
                    </Stack>
                    <FormControlLabel
                        sx={{ mt: 1 }}
                        control={<Switch checked={toAll} onChange={(event) => setToAll(event.target.checked)} color="secondary" />}
                        label={t("companyApp.quote.toAll", "Also send it to the other companies of this category in my city")}
                    />
                </Box>
            )}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<DescriptionRoundedIcon />} title={t("companyApp.quote.what", "What you need")} number={1}>
                <Stack spacing={2.5}>
                    <TextField select required label={t("companyApp.quote.category", "Kind of service")} value={category} onChange={(event) => setCategory(event.target.value)} error={Boolean(errors.category)} helperText={errors.category}>
                        {CATEGORIES.map((item) => (
                            <MenuItem key={item.value} value={item.value}>{categoryLabel(t, item.value)}</MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        required
                        label={t("companyApp.quote.titleField", "In a few words")}
                        placeholder={t("companyApp.quote.titleHint", "e.g. Clean a 3-room flat after works, Website for my shop")}
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        error={Boolean(errors.title)}
                        helperText={errors.title}
                        slotProps={{ htmlInput: { maxLength: 120 } }}
                    />
                    <TextField
                        required
                        multiline
                        minRows={5}
                        label={t("companyApp.quote.description", "Details")}
                        placeholder={t("companyApp.quote.descriptionHint", "Size, quantities, materials, what you expect, access, constraints… The more precise, the better the quotes.")}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        error={Boolean(errors.description)}
                        helperText={errors.description || `${description.length} / 2000`}
                        slotProps={{ htmlInput: { maxLength: 2000 } }}
                    />
                </Stack>
            </FormSection>

            <FormSection icon={<PlaceRoundedIcon />} title={t("companyApp.quote.where", "Where")} number={2}>
                <PlaceField name="place" label={t("companyApp.quote.place", "City and address")} value={place} onChange={setPlace} errors={{ "place.city": errors.city }} color={COLOR} addressHint={t("companyApp.quote.addressHint", "The exact address is shown only to the company you choose.")} />
            </FormSection>

            <FormSection icon={<ScheduleRoundedIcon />} title={t("companyApp.quote.when", "When and budget")} number={3}>
                <Stack spacing={2.5}>
                    <ChoiceChips
                        options={[
                            { value: "asap", label: t("companyApp.quote.asap", "As soon as possible") },
                            { value: "date", label: t("companyApp.quote.onDate", "On a date") },
                            { value: "flexible", label: t("companyApp.quote.flexible", "Flexible") },
                        ]}
                        value={when}
                        onChange={setWhen}
                    />
                    <FormGrid>
                        {when === "date" && (
                            <TextField type="date" label={t("companyApp.quote.date", "Date")} value={date} onChange={(event) => setDate(event.target.value)} error={Boolean(errors.date)} helperText={errors.date} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: moroccoDay(0) } }} />
                        )}
                        <TextField
                            type="number"
                            label={t("companyApp.quote.budget", "My budget (optional)")}
                            value={budget}
                            onChange={(event) => setBudget(event.target.value)}
                            error={Boolean(errors.budget)}
                            helperText={errors.budget || t("companyApp.quote.budgetHint", "Companies see it; they still send their own price.")}
                            slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("companyApp.currency", "MAD")}</InputAdornment> } }}
                        />
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<AddPhotoAlternateRoundedIcon />} title={t("companyApp.quote.photos", "Photos (optional)")} number={4}>
                <UploadDropzone
                    icon={<AddPhotoAlternateRoundedIcon />}
                    title={t("companyApp.quote.photosTitle", "Show the place or what to do")}
                    hint={t("companyApp.quote.photosHint", "Up to 4 photos: companies give a more precise price.")}
                    buttonLabel={t("companyApp.form.addPhotos", "Add photos")}
                    disabled={photos.length >= MAX_PHOTOS}
                    onClick={() => fileInput.current?.click()}
                />
                <input
                    ref={fileInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    hidden
                    onChange={(event) => {
                        const files = [...(event.target.files || [])].slice(0, MAX_PHOTOS - photos.length);
                        setPhotos((current) => [...current, ...files.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))]);
                        event.target.value = "";
                    }}
                />
                {errors.images && <Alert severity="error" sx={{ mt: 1.5 }}>{errors.images}</Alert>}
                <ImagePreviewGrid items={photos.map((photo) => ({ key: photo.key, src: URL.createObjectURL(photo.file), alt: "" }))} onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))} removeLabel={t("companyApp.form.remove", "Remove")} />
            </FormSection>

            <FormSubmitBar
                title={t("companyApp.quote.submitTitle", "Free and without commitment")}
                subtitle={t("companyApp.quote.submitHint", "Your request stays open 7 days. Companies can write to you; their phone appears once you accept a quote.")}
                submitLabel={t("companyApp.quote.submit", "Get quotes")}
                loadingLabel={t("companyApp.quote.sending", "Sending…")}
                loading={saving}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("companyApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
