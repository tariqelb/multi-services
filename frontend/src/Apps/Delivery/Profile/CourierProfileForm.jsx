// src/Apps/Delivery/Profile/CourierProfileForm.jsx
//
// /delivery-man/publish — publish or change my delivery man profile: me,
// where and when I work (city, neighbourhoods, nearby towns, days and hours),
// how I deliver (vehicle, max kg, box size, photos), what I deliver and do
// (cash on delivery, buy for you with an advance), my prices (start, per km,
// per stop, night, urgent), and whether my position shows on the map.
// A verified phone or WhatsApp is needed: clients call the one they choose.

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, CircularProgress, FormControlLabel, InputAdornment, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import TwoWheelerRoundedIcon from "@mui/icons-material/TwoWheelerRounded";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import moroccanCities from "../../../data/moroccanCities";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, FullRow, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import { AREAS, EXTRAS, SERVICES, VEHICLE_FEATURES, VEHICLE_TYPES, WEEK_DAYS, areaLabel, dayLabel, defaultKg, extraLabel, featureLabel, langOf, serviceLabel, vehicleLabel } from "../courierFormat";

const MAX_PHOTOS = 4;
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
    neighbourhoods: [],
    workDays: [1, 2, 3, 4, 5, 6],
    workFrom: "09:00",
    workTo: "21:00",
    vehicle: { type: "motorbike", make: "", model: "", capacityKg: 30, volumeL: "", features: [], plate: "" },
    services: [],
    extras: [],
    maxAdvance: "",
    price: { from: "", perKm: "", perStop: "", night: "", urgent: "" },
    shareLocation: true,
});
const str = (value) => (value === null || value === undefined ? "" : String(value));

export default function CourierProfileForm() {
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
            .get("/courier/me")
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
                        neighbourhoods: profile.neighbourhoods || [],
                        workDays: profile.workDays || [],
                        workFrom: profile.workFrom,
                        workTo: profile.workTo,
                        vehicle: { ...emptyForm().vehicle, ...profile.vehicle, volumeL: str(profile.vehicle.volumeL) },
                        services: profile.services,
                        extras: profile.extras.filter((value) => value !== "buyForMe"),
                        maxAdvance: profile.maxAdvance ? String(profile.maxAdvance) : "",
                        price: Object.fromEntries(Object.entries(profile.price || {}).map(([key, value]) => [key, str(value)])),
                        shareLocation: profile.shareLocation !== false,
                    });
                    setPhotos((profile.images || []).map((image) => ({ key: image.filename, filename: image.filename, path: image.path })));
                } else {
                    setForm((current) => ({ ...current, firstName: data.prefill.firstName, lastName: data.prefill.lastName }));
                }
            })
            .catch(() => !cancelled && setMessage(t("deliveryApp.form.loadFailed", "Unable to load your delivery man profile.")))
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
        if (ok.length < (files?.length || 0)) setMessage(t("deliveryApp.form.photoRules", "Photos: JPG, PNG or WEBP, 5 MB max."));
        setPhotos((current) => [...current, ...ok.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))].slice(0, MAX_PHOTOS));
    };

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const payload = new FormData();
            payload.append("data", JSON.stringify({ ...form, keepImages: photos.filter((photo) => photo.filename).map((photo) => photo.filename) }));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("images", photo.file));
            await axiosInstance.put("/courier/me", payload);
            navigate("/delivery-man/me");
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("deliveryApp.form.failed", "Unable to save your delivery man profile."));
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
                icon={<TwoWheelerRoundedIcon />}
                badge={t("deliveryApp.form.badge", "Delivery man")}
                title={isEdit ? t("deliveryApp.form.editTitle", "My delivery man profile") : t("deliveryApp.form.title", "Become a delivery man on MultiServices")}
                subtitle={t("deliveryApp.form.subtitle", "Clients find you on the list and the map, or post a delivery; you answer with your price. Say where and when you work, how you deliver and your prices.")}
            />
            {!canPublish && (
                <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => navigate("/setting")}>{t("deliveryApp.form.settings", "Settings")}</Button>}>
                    {t("deliveryApp.form.contactRequired", "Verify your phone or WhatsApp number in Settings before publishing: clients need a way to reach you.")}
                </Alert>
            )}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<PersonOutlineRoundedIcon />} title={t("deliveryApp.form.me", "About me")} number={1}>
                <FormGrid>
                    <TextField label={t("deliveryApp.form.firstName", "First name")} required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} error={Boolean(error("firstName"))} helperText={error("firstName")} />
                    <TextField label={t("deliveryApp.form.lastName", "Last name")} value={form.lastName} onChange={(event) => set("lastName", event.target.value)} helperText={t("deliveryApp.form.lastNameHint", "Clients see only the first letter.")} />
                    <TextField label={t("deliveryApp.form.company", "Company name (optional)")} value={form.companyName} onChange={(event) => set("companyName", event.target.value)} inputProps={{ maxLength: 80 }} />
                    <TextField select label={t("deliveryApp.form.contactPreference", "Clients can")} value={form.contactPreference} onChange={(event) => set("contactPreference", event.target.value)}>
                        <MenuItem value="both">{t("deliveryApp.form.contactBoth", "Call me or send a WhatsApp")}</MenuItem>
                        <MenuItem value="call">{t("deliveryApp.form.contactCall", "Call me only")}</MenuItem>
                        <MenuItem value="whatsapp">{t("deliveryApp.form.contactWhatsapp", "WhatsApp only")}</MenuItem>
                    </TextField>
                    <FullRow>
                        <TextField
                            fullWidth
                            multiline
                            minRows={2}
                            label={t("deliveryApp.form.bio", "A few words for your clients (optional)")}
                            placeholder={t("deliveryApp.form.bioHint", "e.g. Fast deliveries in Agadir by motorbike, meals, pharmacy and parcels.")}
                            value={form.bio}
                            onChange={(event) => set("bio", event.target.value)}
                            inputProps={{ maxLength: 800 }}
                        />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSection icon={<RouteRoundedIcon />} title={t("deliveryApp.form.where", "Where I work")} number={2}>
                <Stack spacing={2.5}>
                    <Autocomplete
                        options={moroccanCities}
                        value={cityOf(form.baseCity)}
                        onChange={(_, option) => set("baseCity", option?.en || "")}
                        getOptionLabel={cityLabel}
                        isOptionEqualToValue={(option, value) => option.en === value.en}
                        renderInput={(props) => (
                            <TextField {...props} required label={t("deliveryApp.form.baseCity", "My city")} error={Boolean(error("baseCity"))} helperText={error("baseCity") || t("deliveryApp.form.baseCityHint", "You receive the requests of clients in this city.")} />
                        )}
                    />
                    <Autocomplete
                        multiple
                        freeSolo
                        options={[]}
                        value={form.neighbourhoods}
                        onChange={(_, values) => set("neighbourhoods", values.map((value) => String(value).trim()).filter(Boolean).slice(0, 20))}
                        renderInput={(props) => <TextField {...props} label={t("deliveryApp.form.neighbourhoods", "Neighbourhoods I cover (optional)")} helperText={t("deliveryApp.form.neighbourhoodsHint", "Type a neighbourhood and press Enter. Empty: the whole city.")} />}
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
                            renderInput={(props) => <TextField {...props} label={t("deliveryApp.form.intercityCities", "Nearby towns I go to")} helperText={t("deliveryApp.form.intercityHint", "Leave empty if you go to any nearby town.")} />}
                        />
                    )}
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("deliveryApp.form.workDays", "Days I work")}</Typography>
                        <ChoiceChips multiple options={WEEK_DAYS.map((day) => ({ value: day, label: dayLabel(t, day) }))} value={form.workDays} onChange={(value) => set("workDays", value)} />
                        {error("workDays") && <Typography variant="caption" color="error">{error("workDays")}</Typography>}
                    </Box>
                    <FormGrid>
                        <TextField type="time" label={t("deliveryApp.form.workFrom", "From")} value={form.workFrom} onChange={(event) => set("workFrom", event.target.value)} slotProps={{ inputLabel: { shrink: true } }} error={Boolean(error("workFrom"))} helperText={error("workFrom")} />
                        <TextField type="time" label={t("deliveryApp.form.workTo", "To")} value={form.workTo} onChange={(event) => set("workTo", event.target.value)} slotProps={{ inputLabel: { shrink: true } }} helperText={t("deliveryApp.form.workToHint", "After midnight is fine (e.g. 18:00 → 02:00).")} />
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<TwoWheelerRoundedIcon />} title={t("deliveryApp.form.vehicle", "How I deliver")} number={3}>
                <Stack spacing={2.5}>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("deliveryApp.form.vehicleType", "On foot or with")}</Typography>
                        <ChoiceChips options={VEHICLE_TYPES.map((item) => ({ value: item.value, label: vehicleLabel(t, item.value) }))} value={form.vehicle.type} onChange={chooseType} />
                    </Box>
                    <FormGrid>
                        <TextField
                            type="number"
                            required
                            label={t("deliveryApp.form.capacity", "I carry up to")}
                            value={form.vehicle.capacityKg}
                            onChange={(event) => {
                                kgTouched.current = true;
                                setVehicle("capacityKg", event.target.value);
                            }}
                            InputProps={{ endAdornment: <InputAdornment position="end">kg</InputAdornment> }}
                            error={Boolean(error("vehicle.capacityKg"))}
                            helperText={error("vehicle.capacityKg") || t("deliveryApp.form.capacityHint", "The heaviest thing you can take.")}
                        />
                        <TextField
                            type="number"
                            label={t("deliveryApp.form.volume", "Box / bag size (optional)")}
                            value={form.vehicle.volumeL}
                            onChange={(event) => setVehicle("volumeL", event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.form.litres", "litres")}</InputAdornment> }}
                            error={Boolean(error("vehicle.volumeL"))}
                            helperText={error("vehicle.volumeL") || t("deliveryApp.form.volumeHint", "A usual delivery box is about 40 to 60 litres.")}
                        />
                        <TextField label={t("deliveryApp.form.make", "Make")} placeholder="Honda, Yamaha, Dacia…" value={form.vehicle.make} onChange={(event) => setVehicle("make", event.target.value)} />
                        <TextField label={t("deliveryApp.form.model", "Model")} placeholder="Wave, Crypton, Dokker…" value={form.vehicle.model} onChange={(event) => setVehicle("model", event.target.value)} />
                        <TextField label={t("deliveryApp.form.plate", "Plate number")} value={form.vehicle.plate} onChange={(event) => setVehicle("plate", event.target.value)} helperText={t("deliveryApp.form.plateHint", "Shown only to the client who accepted your price.")} />
                        <FullRow>
                            <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("deliveryApp.form.features", "I have")}</Typography>
                            <ChoiceChips multiple options={VEHICLE_FEATURES.map((item) => ({ value: item.value, label: featureLabel(t, item.value) }))} value={form.vehicle.features} onChange={(value) => setVehicle("features", value)} />
                        </FullRow>
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<Inventory2OutlinedIcon />} title={t("deliveryApp.form.services", "What I deliver")} number={4}>
                <Stack spacing={2.5}>
                    <Box>
                        <ChoiceChips multiple options={SERVICES.map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))} value={form.services} onChange={(value) => set("services", value)} />
                        {error("services") && <Typography variant="caption" color="error">{error("services")}</Typography>}
                    </Box>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("deliveryApp.form.extras", "I also do")}</Typography>
                        <ChoiceChips multiple options={EXTRAS.filter((item) => item.value !== "buyForMe").map((item) => ({ value: item.value, label: extraLabel(t, item.value) }))} value={form.extras} onChange={(value) => set("extras", value)} />
                    </Box>
                    <TextField
                        type="number"
                        label={t("deliveryApp.form.maxAdvance", "“Buy for me”: I can advance up to")}
                        value={form.maxAdvance}
                        onChange={(event) => set("maxAdvance", event.target.value)}
                        InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.currency", "MAD")}</InputAdornment> }}
                        error={Boolean(error("maxAdvance"))}
                        helperText={error("maxAdvance") || t("deliveryApp.form.maxAdvanceHint", "You buy for the client and he pays you back on delivery. Empty: you do not buy for clients.")}
                    />
                </Stack>
            </FormSection>

            <FormSection icon={<PaidOutlinedIcon />} title={t("deliveryApp.form.prices", "My prices")} number={5}>
                <FormGrid>
                    {[
                        ["from", t("deliveryApp.form.priceFrom", "Starting price"), true, t("deliveryApp.form.priceFromHint", "What a short delivery costs.")],
                        ["perKm", t("deliveryApp.form.perKm", "Per km"), false, t("deliveryApp.form.perKmHint", "Added for each km between the two places.")],
                        ["perStop", t("deliveryApp.form.perStop", "Per extra stop"), false, ""],
                        ["urgent", t("deliveryApp.form.urgent", "Extra when urgent"), false, ""],
                        ["night", t("deliveryApp.form.night", "Extra at night"), false, ""],
                    ].map(([key, label, required, hint]) => (
                        <TextField
                            key={key}
                            type="number"
                            required={required}
                            label={label}
                            value={form.price[key] ?? ""}
                            onChange={(event) => set("price", { ...form.price, [key]: event.target.value })}
                            InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.currency", "MAD")}</InputAdornment> }}
                            inputProps={{ min: 0, step: key === "perKm" ? 0.5 : 1 }}
                            error={Boolean(error(`price.${key}`))}
                            helperText={error(`price.${key}`) || hint}
                        />
                    ))}
                    <FullRow>
                        <FormControlLabel
                            control={<Switch checked={form.shareLocation} onChange={(event) => set("shareLocation", event.target.checked)} />}
                            label={
                                <Box>
                                    <Typography sx={{ fontWeight: 600 }}>{t("deliveryApp.form.shareLocation", "Show me on the map while I am available")}</Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                        {t("deliveryApp.form.shareLocationHint", "Clients only see an area of about 1 km, never your exact place, and only while you are available. Off: you are shown at your city.")}
                                    </Typography>
                                </Box>
                            }
                            sx={{ alignItems: "flex-start", "& .MuiSwitch-root": { mt: -0.5 } }}
                        />
                    </FullRow>
                </FormGrid>
            </FormSection>

            <FormSection icon={<AddPhotoAlternateOutlinedIcon />} title={t("deliveryApp.form.photos", "Photos (recommended)")} number={6}>
                <input ref={photoInput} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(event) => { addPhotos(event.target.files); event.target.value = ""; }} />
                {photos.length < MAX_PHOTOS && (
                    <UploadDropzone
                        icon={<AddPhotoAlternateOutlinedIcon />}
                        title={t("deliveryApp.form.addPhotos", "Add a photo of you with your motorbike, bike or car")}
                        hint={t("deliveryApp.form.photosHint", "Up to {{max}} photos · JPG, PNG or WEBP · 5 MB max", { max: MAX_PHOTOS })}
                        buttonLabel={t("deliveryApp.form.browse", "Choose photos")}
                        onClick={() => photoInput.current?.click()}
                    />
                )}
                {error("images") && <Alert severity="error" sx={{ mt: 1.5 }}>{error("images")}</Alert>}
                <ImagePreviewGrid
                    items={previews}
                    onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))}
                    countLabel={`${photos.length} / ${MAX_PHOTOS}`}
                    mainLabel={t("deliveryApp.form.mainPhoto", "Main")}
                    removeLabel={t("deliveryApp.form.removePhoto", "Remove")}
                />
            </FormSection>

            <FormSubmitBar
                title={isEdit ? t("deliveryApp.form.saveTitle", "Save your changes") : t("deliveryApp.form.publishTitle", "Publish your profile")}
                subtitle={t("deliveryApp.form.submitHint", "Then switch on “Available” and open “Requests for me” to see the deliveries around you.")}
                submitLabel={isEdit ? t("deliveryApp.form.save", "Save") : t("deliveryApp.form.publish", "Publish")}
                loadingLabel={t("deliveryApp.form.saving", "Saving...")}
                loading={saving}
                disabled={!canPublish}
                onSubmit={submit}
                onCancel={isEdit ? () => navigate("/delivery-man/me") : undefined}
                cancelLabel={t("deliveryApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
