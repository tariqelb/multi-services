// src/Apps/Driver/Profile/DriverProfileForm.jsx
//
// /driver/publish — publish or change my taxi driver profile: me, where I
// drive (inside my city, to other cities, both), my taxi and its photos.
// A verified phone or WhatsApp is needed: clients call the driver they choose.

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, FormControlLabel, MenuItem, Stack, Switch, TextField } from "@mui/material";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import moroccanCities from "../../../data/moroccanCities";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import { CAR_COLORS, LANGUAGES, SERVICE_AREAS, areaLabel, colorLabel, languageLabel, langOf } from "../driverFormat";

const MAX_PHOTOS = 4;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE = 5 * 1024 * 1024;

const emptyForm = () => ({
    firstName: "",
    lastName: "",
    bio: "",
    languages: ["ar"],
    contactPreference: "both",
    baseCity: "",
    serviceArea: "city",
    intercityCities: [],
    acceptsParcels: true,
    taxiNumber: "",
    car: { make: "", model: "", color: "", year: "", seats: 4, plate: "", airConditioning: false },
});

export default function DriverProfileForm() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [form, setForm] = useState(emptyForm);
    const [photos, setPhotos] = useState([]);
    const [contact, setContact] = useState(null);
    const [isEdit, setIsEdit] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const photoInput = useRef(null);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/driver/me")
            .then(({ data }) => {
                if (cancelled) return;
                setContact(data.contact);
                const profile = data.profile;
                if (profile) {
                    setIsEdit(true);
                    setForm({
                        firstName: profile.firstName,
                        lastName: profile.lastName,
                        bio: profile.bio,
                        languages: profile.languages,
                        contactPreference: profile.contactPreference,
                        baseCity: profile.baseCity,
                        serviceArea: profile.serviceArea,
                        intercityCities: profile.intercityCities,
                        acceptsParcels: profile.acceptsParcels !== false,
                        taxiNumber: profile.taxiNumber,
                        car: { ...emptyForm().car, ...profile.car, year: profile.car.year ?? "" },
                    });
                    setPhotos((profile.carImages || []).map((image) => ({ key: image.filename, filename: image.filename, path: image.path })));
                } else {
                    setForm((current) => ({ ...current, firstName: data.prefill.firstName, lastName: data.prefill.lastName }));
                }
            })
            .catch(() => !cancelled && setMessage(t("driverApp.form.loadFailed", "Unable to load your driver profile.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const setCar = (key, value) => setForm((current) => ({ ...current, car: { ...current.car, [key]: value } }));
    const error = (key) => errors[key] || "";

    const previews = useMemo(
        () => photos.map((photo) => ({ key: photo.key, src: photo.file ? URL.createObjectURL(photo.file) : getImageUrl(photo.path), alt: "", local: Boolean(photo.file) })),
        [photos]
    );
    useEffect(() => () => previews.forEach((item) => item.local && URL.revokeObjectURL(item.src)), [previews]);

    const addPhotos = (files) => {
        const ok = [...(files || [])].filter((file) => PHOTO_TYPES.includes(file.type) && file.size <= MAX_FILE);
        if (ok.length < (files?.length || 0)) setMessage(t("driverApp.form.photoRules", "Photos: JPG, PNG or WEBP, 5 MB max."));
        setPhotos((current) => [...current, ...ok.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))].slice(0, MAX_PHOTOS));
    };

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const payload = new FormData();
            payload.append("data", JSON.stringify({ ...form, keepImages: photos.filter((photo) => photo.filename).map((photo) => photo.filename) }));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("carImages", photo.file));
            await axiosInstance.put("/driver/me", payload);
            navigate("/driver/me");
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("driverApp.form.failed", "Unable to save your driver profile."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <FormPage>
                <Box sx={{ display: "grid", placeItems: "center", minHeight: 300 }}>
                    <CircularProgress />
                </Box>
            </FormPage>
        );
    }

    const cityOf = (value) => moroccanCities.find((city) => city.en === value) || null;
    const cityLabel = (option) => (lang === "ar" ? option.ar || option.en : option.en);
    const canPublish = contact?.canPublish;

    return (
        <FormPage>
            <FormPageHeader
                icon={<LocalTaxiRoundedIcon />}
                badge={t("driverApp.form.badge", "Taxi driver")}
                title={isEdit ? t("driverApp.form.editTitle", "My driver profile") : t("driverApp.form.title", "Become a taxi driver on MultiServices")}
                subtitle={t("driverApp.form.subtitle", "Clients of your city ask for a taxi; you answer with your price. Fill in your profile and your taxi.")}
            />
            {!canPublish && (
                <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => navigate("/setting")}>{t("driverApp.form.settings", "Settings")}</Button>}>
                    {t("driverApp.form.contactRequired", "Verify your phone or WhatsApp number in Settings before publishing: clients need a way to reach you.")}
                </Alert>
            )}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<PersonOutlineRoundedIcon />} title={t("driverApp.form.me", "About me")} number={1}>
                <FormGrid>
                    <TextField label={t("driverApp.form.firstName", "First name")} required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} error={Boolean(error("firstName"))} helperText={error("firstName")} />
                    <TextField label={t("driverApp.form.lastName", "Last name")} value={form.lastName} onChange={(event) => set("lastName", event.target.value)} helperText={t("driverApp.form.lastNameHint", "Clients see only the first letter.")} />
                    <FullRow>
                        <TextField
                            fullWidth
                            multiline
                            minRows={2}
                            label={t("driverApp.form.bio", "A few words for your clients (optional)")}
                            placeholder={t("driverApp.form.bioHint", "e.g. Taxi driver for 10 years in Agadir, airport and Taghazout every day.")}
                            value={form.bio}
                            onChange={(event) => set("bio", event.target.value)}
                            inputProps={{ maxLength: 600 }}
                        />
                    </FullRow>
                    <FullRow>
                        <Box sx={{ mb: 1, fontWeight: 700 }}>{t("driverApp.form.languages", "Languages I speak")}</Box>
                        <ChoiceChips multiple options={LANGUAGES.map((value) => ({ value, label: languageLabel(t, value) }))} value={form.languages} onChange={(value) => set("languages", value)} />
                    </FullRow>
                    <TextField select label={t("driverApp.form.contactPreference", "Clients can")} value={form.contactPreference} onChange={(event) => set("contactPreference", event.target.value)}>
                        <MenuItem value="both">{t("driverApp.form.contactBoth", "Call me or send a WhatsApp")}</MenuItem>
                        <MenuItem value="call">{t("driverApp.form.contactCall", "Call me only")}</MenuItem>
                        <MenuItem value="whatsapp">{t("driverApp.form.contactWhatsapp", "WhatsApp only")}</MenuItem>
                    </TextField>
                </FormGrid>
            </FormSection>

            <FormSection icon={<RouteRoundedIcon />} title={t("driverApp.form.where", "Where I drive")} number={2}>
                <Stack spacing={2.5}>
                    <Autocomplete
                        options={moroccanCities}
                        value={cityOf(form.baseCity)}
                        onChange={(_, option) => set("baseCity", option?.en || "")}
                        getOptionLabel={cityLabel}
                        isOptionEqualToValue={(option, value) => option.en === value.en}
                        renderInput={(props) => <TextField {...props} required label={t("driverApp.form.baseCity", "My city")} error={Boolean(error("baseCity"))} helperText={error("baseCity") || t("driverApp.form.baseCityHint", "You receive the requests of clients in this city.")} />}
                    />
                    <ChoiceChips options={SERVICE_AREAS.map((value) => ({ value, label: areaLabel(t, value) }))} value={form.serviceArea} onChange={(value) => set("serviceArea", value)} />
                    {form.serviceArea !== "city" && (
                        <Autocomplete
                            multiple
                            options={moroccanCities.filter((city) => city.en !== form.baseCity)}
                            value={form.intercityCities.map(cityOf).filter(Boolean)}
                            onChange={(_, options) => set("intercityCities", options.map((option) => option.en))}
                            getOptionLabel={cityLabel}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => (
                                <TextField {...props} label={t("driverApp.form.intercityCities", "Cities I drive to")} helperText={t("driverApp.form.intercityHint", "Leave empty if you go to any city.")} />
                            )}
                        />
                    )}
                    <FormControlLabel
                        control={<Switch checked={form.acceptsParcels !== false} onChange={(event) => set("acceptsParcels", event.target.checked)} />}
                        label={t("driverApp.form.acceptsParcels", "I also carry parcels (clients send a small package with me)")}
                    />
                </Stack>
            </FormSection>

            <FormSection icon={<LocalTaxiRoundedIcon />} title={t("driverApp.form.taxi", "My taxi")} number={3}>
                <FormGrid>
                    <TextField label={t("driverApp.form.make", "Make")} required placeholder="Dacia, Mercedes, Peugeot…" value={form.car.make} onChange={(event) => setCar("make", event.target.value)} error={Boolean(error("car.make"))} helperText={error("car.make")} />
                    <TextField label={t("driverApp.form.model", "Model")} placeholder="Logan, Lodgy, 220…" value={form.car.model} onChange={(event) => setCar("model", event.target.value)} />
                    <TextField select label={t("driverApp.form.color", "Color")} value={form.car.color} onChange={(event) => setCar("color", event.target.value)}>
                        <MenuItem value="">—</MenuItem>
                        {CAR_COLORS.map((value) => (
                            <MenuItem key={value} value={value}>{colorLabel(t, value)}</MenuItem>
                        ))}
                    </TextField>
                    <TextField type="number" label={t("driverApp.form.year", "Year")} value={form.car.year} onChange={(event) => setCar("year", event.target.value)} error={Boolean(error("car.year"))} helperText={error("car.year")} />
                    <TextField
                        type="number"
                        required
                        label={t("driverApp.form.seats", "Places for passengers")}
                        value={form.car.seats}
                        onChange={(event) => setCar("seats", event.target.value)}
                        inputProps={{ min: 1, max: 8 }}
                        error={Boolean(error("car.seats"))}
                        helperText={error("car.seats")}
                    />
                    <TextField label={t("driverApp.form.taxiNumber", "Taxi number")} placeholder="125" value={form.taxiNumber} onChange={(event) => set("taxiNumber", event.target.value)} InputProps={{ startAdornment: <BadgeOutlinedIcon sx={{ mr: 1, color: "text.secondary" }} /> }} />
                    <TextField label={t("driverApp.form.plate", "Plate number")} value={form.car.plate} onChange={(event) => setCar("plate", event.target.value)} helperText={t("driverApp.form.plateHint", "Shown only to the client who accepted your price.")} />
                    <FormControlLabel control={<Switch checked={Boolean(form.car.airConditioning)} onChange={(event) => setCar("airConditioning", event.target.checked)} />} label={t("driverApp.form.ac", "Air conditioning")} />
                </FormGrid>
            </FormSection>

            <FormSection icon={<AddPhotoAlternateOutlinedIcon />} title={t("driverApp.form.photos", "Photos of my taxi (optional)")} number={4}>
                <input ref={photoInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                {photos.length < MAX_PHOTOS && (
                    <UploadDropzone
                        icon={<AddPhotoAlternateOutlinedIcon />}
                        title={t("driverApp.form.addPhotos", "Add photos of your taxi")}
                        hint={t("driverApp.form.photosHint", "Up to {{max}} photos · JPG, PNG or WEBP · 5 MB max", { max: MAX_PHOTOS })}
                        buttonLabel={t("driverApp.form.browse", "Choose photos")}
                        onClick={() => photoInput.current?.click()}
                    />
                )}
                {error("carImages") && <Alert severity="error" sx={{ mt: 1.5 }}>{error("carImages")}</Alert>}
                <ImagePreviewGrid
                    items={previews}
                    onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))}
                    countLabel={`${photos.length} / ${MAX_PHOTOS}`}
                    mainLabel={t("driverApp.form.mainPhoto", "Main")}
                    removeLabel={t("driverApp.form.removePhoto", "Remove")}
                />
            </FormSection>

            <FormSubmitBar
                title={isEdit ? t("driverApp.form.saveTitle", "Save your changes") : t("driverApp.form.publishTitle", "Publish your profile")}
                subtitle={t("driverApp.form.submitHint", "Then go online on the “Ride requests” page to receive clients.")}
                submitLabel={isEdit ? t("driverApp.form.save", "Save") : t("driverApp.form.publish", "Publish")}
                loadingLabel={t("driverApp.form.saving", "Saving...")}
                loading={saving}
                disabled={!canPublish}
                onSubmit={submit}
                onCancel={isEdit ? () => navigate("/driver/me") : undefined}
                cancelLabel={t("driverApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
