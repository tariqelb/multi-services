// src/Apps/Transporter/Profile/TransporterProfileForm.jsx
//
// /transporter/publish — publish or change my transporter profile: me, where
// I work (my city, city to city, the cities I go to), my vehicle (type, kg,
// volume, what it has, photos), what I move, helpers, starting price.
// A verified phone or WhatsApp is needed: clients call the transporter they choose.

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, InputAdornment, MenuItem, Stack, TextField, Typography } from "@mui/material";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import moroccanCities from "../../../data/moroccanCities";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import { AREAS, EXTRAS, PRICE_UNITS, SERVICES, VEHICLE_FEATURES, VEHICLE_TYPES, areaLabel, defaultKg, extraLabel, featureLabel, langOf, serviceLabel, unitLabel, vehicleLabel } from "../transporterFormat";

const MAX_PHOTOS = 8;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE = 5 * 1024 * 1024;

const emptyForm = () => ({
    firstName: "",
    lastName: "",
    companyName: "",
    bio: "",
    contactPreference: "both",
    baseCity: "",
    serviceArea: "city",
    intercityCities: [],
    vehicle: { type: "van", make: "", model: "", year: "", capacityKg: 1500, volumeM3: "", features: [], plate: "" },
    services: [],
    extras: [],
    helpers: 0,
    price: { from: "", unit: "trip" },
});

export default function TransporterProfileForm() {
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
    const kgTouched = useRef(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/transporter/me")
            .then(({ data }) => {
                if (cancelled) return;
                setContact(data.contact);
                const profile = data.profile;
                if (profile) {
                    setIsEdit(true);
                    kgTouched.current = true;
                    setForm({
                        ...emptyForm(),
                        firstName: profile.firstName,
                        lastName: profile.lastName,
                        companyName: profile.companyName,
                        bio: profile.bio,
                        contactPreference: profile.contactPreference,
                        baseCity: profile.baseCity,
                        serviceArea: profile.serviceArea,
                        intercityCities: profile.intercityCities,
                        vehicle: { ...emptyForm().vehicle, ...profile.vehicle, year: profile.vehicle.year ?? "", volumeM3: profile.vehicle.volumeM3 ?? "" },
                        services: profile.services,
                        extras: profile.extras.filter((value) => value !== "helpers"),
                        helpers: profile.helpers,
                        price: { from: profile.price.from ?? "", unit: profile.price.unit },
                    });
                    setPhotos((profile.images || []).map((image) => ({ key: image.filename, filename: image.filename, path: image.path })));
                } else {
                    setForm((current) => ({ ...current, firstName: data.prefill.firstName, lastName: data.prefill.lastName }));
                }
            })
            .catch(() => !cancelled && setMessage(t("transporterApp.form.loadFailed", "Unable to load your transporter profile.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
    const setVehicle = (key, value) => setForm((current) => ({ ...current, vehicle: { ...current.vehicle, [key]: value } }));
    const chooseType = (type) =>
        setForm((current) => ({ ...current, vehicle: { ...current.vehicle, type, ...(kgTouched.current ? {} : { capacityKg: defaultKg(type) }) } }));
    const error = (key) => errors[key] || "";

    const previews = useMemo(
        () => photos.map((photo) => ({ key: photo.key, src: photo.file ? URL.createObjectURL(photo.file) : getImageUrl(photo.path), alt: "", local: Boolean(photo.file) })),
        [photos]
    );
    useEffect(() => () => previews.forEach((item) => item.local && URL.revokeObjectURL(item.src)), [previews]);

    const addPhotos = (files) => {
        const ok = [...(files || [])].filter((file) => PHOTO_TYPES.includes(file.type) && file.size <= MAX_FILE);
        if (ok.length < (files?.length || 0)) setMessage(t("transporterApp.form.photoRules", "Photos: JPG, PNG or WEBP, 5 MB max."));
        setPhotos((current) => [...current, ...ok.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))].slice(0, MAX_PHOTOS));
    };

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const payload = new FormData();
            const extras = Number(form.helpers) > 0 ? [...form.extras, "helpers"] : form.extras;
            payload.append("data", JSON.stringify({ ...form, extras, keepImages: photos.filter((photo) => photo.filename).map((photo) => photo.filename) }));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("images", photo.file));
            await axiosInstance.put("/transporter/me", payload);
            navigate("/transporter/me");
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("transporterApp.form.failed", "Unable to save your transporter profile."));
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
                icon={<LocalShippingRoundedIcon />}
                badge={t("transporterApp.form.badge", "Transporter")}
                title={isEdit ? t("transporterApp.form.editTitle", "My transporter profile") : t("transporterApp.form.title", "Publish my vehicle on MultiServices")}
                subtitle={t("transporterApp.form.subtitle", "Clients look for a vehicle to move their things, or post a request; you answer with your price. Describe your vehicle and what you move.")}
            />
            {!canPublish && (
                <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => navigate("/setting")}>{t("transporterApp.form.settings", "Settings")}</Button>}>
                    {t("transporterApp.form.contactRequired", "Verify your phone or WhatsApp number in Settings before publishing: clients need a way to reach you.")}
                </Alert>
            )}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<PersonOutlineRoundedIcon />} title={t("transporterApp.form.me", "About me")} number={1}>
                <FormGrid>
                    <TextField label={t("transporterApp.form.firstName", "First name")} required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} error={Boolean(error("firstName"))} helperText={error("firstName")} />
                    <TextField label={t("transporterApp.form.lastName", "Last name")} value={form.lastName} onChange={(event) => set("lastName", event.target.value)} helperText={t("transporterApp.form.lastNameHint", "Clients see only the first letter.")} />
                    <TextField label={t("transporterApp.form.company", "Company name (optional)")} value={form.companyName} onChange={(event) => set("companyName", event.target.value)} inputProps={{ maxLength: 80 }} />
                    <TextField select label={t("transporterApp.form.contactPreference", "Clients can")} value={form.contactPreference} onChange={(event) => set("contactPreference", event.target.value)}>
                        <MenuItem value="both">{t("transporterApp.form.contactBoth", "Call me or send a WhatsApp")}</MenuItem>
                        <MenuItem value="call">{t("transporterApp.form.contactCall", "Call me only")}</MenuItem>
                        <MenuItem value="whatsapp">{t("transporterApp.form.contactWhatsapp", "WhatsApp only")}</MenuItem>
                    </TextField>
                    <FullRow>
                        <TextField
                            fullWidth
                            multiline
                            minRows={2}
                            label={t("transporterApp.form.bio", "A few words for your clients (optional)")}
                            placeholder={t("transporterApp.form.bioHint", "e.g. Moves in Agadir and to Marrakech for 8 years, careful with furniture.")}
                            value={form.bio}
                            onChange={(event) => set("bio", event.target.value)}
                            inputProps={{ maxLength: 800 }}
                        />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSection icon={<RouteRoundedIcon />} title={t("transporterApp.form.where", "Where I work")} number={2}>
                <Stack spacing={2.5}>
                    <Autocomplete
                        options={moroccanCities}
                        value={cityOf(form.baseCity)}
                        onChange={(_, option) => set("baseCity", option?.en || "")}
                        getOptionLabel={cityLabel}
                        isOptionEqualToValue={(option, value) => option.en === value.en}
                        renderInput={(props) => (
                            <TextField {...props} required label={t("transporterApp.form.baseCity", "My city")} error={Boolean(error("baseCity"))} helperText={error("baseCity") || t("transporterApp.form.baseCityHint", "You receive the requests of clients in this city.")} />
                        )}
                    />
                    <ChoiceChips options={AREAS.map((item) => ({ value: item.value, label: areaLabel(t, item.value) }))} value={form.serviceArea} onChange={(value) => set("serviceArea", value)} />
                    {form.serviceArea !== "city" && (
                        <Autocomplete
                            multiple
                            options={moroccanCities.filter((city) => city.en !== form.baseCity)}
                            value={form.intercityCities.map(cityOf).filter(Boolean)}
                            onChange={(_, options) => set("intercityCities", options.map((option) => option.en))}
                            getOptionLabel={cityLabel}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} label={t("transporterApp.form.intercityCities", "Cities I go to")} helperText={t("transporterApp.form.intercityHint", "Leave empty if you go to any city.")} />}
                        />
                    )}
                </Stack>
            </FormSection>

            <FormSection icon={<LocalShippingRoundedIcon />} title={t("transporterApp.form.vehicle", "My vehicle")} number={3}>
                <Stack spacing={2.5}>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("transporterApp.form.vehicleType", "Type of vehicle")}</Typography>
                        <ChoiceChips options={VEHICLE_TYPES.map((item) => ({ value: item.value, label: vehicleLabel(t, item.value) }))} value={form.vehicle.type} onChange={chooseType} />
                    </Box>
                    <FormGrid>
                        <TextField
                            type="number"
                            required
                            label={t("transporterApp.form.capacity", "It carries up to")}
                            value={form.vehicle.capacityKg}
                            onChange={(event) => {
                                kgTouched.current = true;
                                setVehicle("capacityKg", event.target.value);
                            }}
                            InputProps={{ endAdornment: <InputAdornment position="end">kg</InputAdornment> }}
                            error={Boolean(error("vehicle.capacityKg"))}
                            helperText={error("vehicle.capacityKg") || t("transporterApp.form.capacityHint", "The weight you can load (1 t = 1000 kg).")}
                        />
                        <TextField
                            type="number"
                            label={t("transporterApp.form.volume", "Volume (optional)")}
                            value={form.vehicle.volumeM3}
                            onChange={(event) => setVehicle("volumeM3", event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">m³</InputAdornment> }}
                            error={Boolean(error("vehicle.volumeM3"))}
                            helperText={error("vehicle.volumeM3")}
                        />
                        <TextField label={t("transporterApp.form.make", "Make")} placeholder="Isuzu, Mercedes, Renault…" value={form.vehicle.make} onChange={(event) => setVehicle("make", event.target.value)} />
                        <TextField label={t("transporterApp.form.model", "Model")} placeholder="NPR, Sprinter, Master…" value={form.vehicle.model} onChange={(event) => setVehicle("model", event.target.value)} />
                        <TextField type="number" label={t("transporterApp.form.year", "Year")} value={form.vehicle.year} onChange={(event) => setVehicle("year", event.target.value)} error={Boolean(error("vehicle.year"))} helperText={error("vehicle.year")} />
                        <TextField label={t("transporterApp.form.plate", "Plate number")} value={form.vehicle.plate} onChange={(event) => setVehicle("plate", event.target.value)} helperText={t("transporterApp.form.plateHint", "Shown only to the client who accepted your price.")} />
                        <FullRow>
                            <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("transporterApp.form.features", "My vehicle has")}</Typography>
                            <ChoiceChips multiple options={VEHICLE_FEATURES.map((item) => ({ value: item.value, label: featureLabel(t, item.value) }))} value={form.vehicle.features} onChange={(value) => setVehicle("features", value)} />
                        </FullRow>
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<Inventory2OutlinedIcon />} title={t("transporterApp.form.services", "What I move")} number={4}>
                <Stack spacing={2.5}>
                    <Box>
                        <ChoiceChips multiple options={SERVICES.map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))} value={form.services} onChange={(value) => set("services", value)} />
                        {error("services") && <Typography variant="caption" color="error">{error("services")}</Typography>}
                    </Box>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("transporterApp.form.extras", "I also do")}</Typography>
                        <ChoiceChips multiple options={EXTRAS.filter((item) => item.value !== "helpers").map((item) => ({ value: item.value, label: extraLabel(t, item.value) }))} value={form.extras} onChange={(value) => set("extras", value)} />
                    </Box>
                    <FormGrid>
                        <TextField
                            type="number"
                            label={t("transporterApp.form.helpers", "Helpers who load with me")}
                            value={form.helpers}
                            onChange={(event) => set("helpers", event.target.value)}
                            inputProps={{ min: 0, max: 10 }}
                            error={Boolean(error("helpers"))}
                            helperText={error("helpers") || t("transporterApp.form.helpersHint", "0 if you load alone.")}
                        />
                        <Stack direction="row" spacing={1}>
                            <TextField
                                type="number"
                                fullWidth
                                label={t("transporterApp.form.priceFrom", "Starting price (optional)")}
                                value={form.price.from}
                                onChange={(event) => set("price", { ...form.price, from: event.target.value })}
                                InputProps={{ endAdornment: <InputAdornment position="end">{t("transporterApp.currency", "MAD")}</InputAdornment> }}
                                error={Boolean(error("price.from"))}
                                helperText={error("price.from")}
                            />
                            <TextField select label={t("transporterApp.form.priceUnit", "Per")} value={form.price.unit} onChange={(event) => set("price", { ...form.price, unit: event.target.value })} sx={{ minWidth: 130 }}>
                                {PRICE_UNITS.map((item) => (
                                    <MenuItem key={item.value} value={item.value}>{unitLabel(t, item.value)}</MenuItem>
                                ))}
                            </TextField>
                        </Stack>
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<AddPhotoAlternateOutlinedIcon />} title={t("transporterApp.form.photos", "Photos of my vehicle (recommended)")} number={5}>
                <input ref={photoInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                {photos.length < MAX_PHOTOS && (
                    <UploadDropzone
                        icon={<AddPhotoAlternateOutlinedIcon />}
                        title={t("transporterApp.form.addPhotos", "Add photos of your vehicle")}
                        hint={t("transporterApp.form.photosHint", "Up to {{max}} photos · JPG, PNG or WEBP · 5 MB max", { max: MAX_PHOTOS })}
                        buttonLabel={t("transporterApp.form.browse", "Choose photos")}
                        onClick={() => photoInput.current?.click()}
                    />
                )}
                {error("images") && <Alert severity="error" sx={{ mt: 1.5 }}>{error("images")}</Alert>}
                <ImagePreviewGrid
                    items={previews}
                    onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))}
                    countLabel={`${photos.length} / ${MAX_PHOTOS}`}
                    mainLabel={t("transporterApp.form.mainPhoto", "Main")}
                    removeLabel={t("transporterApp.form.removePhoto", "Remove")}
                />
            </FormSection>

            <FormSubmitBar
                title={isEdit ? t("transporterApp.form.saveTitle", "Save your changes") : t("transporterApp.form.publishTitle", "Publish your profile")}
                subtitle={t("transporterApp.form.submitHint", "Then open “Requests for me” to see the clients who need a vehicle.")}
                submitLabel={isEdit ? t("transporterApp.form.save", "Save") : t("transporterApp.form.publish", "Publish")}
                loadingLabel={t("transporterApp.form.saving", "Saving...")}
                loading={saving}
                disabled={!canPublish}
                onSubmit={submit}
                onCancel={isEdit ? () => navigate("/transporter/me") : undefined}
                cancelLabel={t("transporterApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
