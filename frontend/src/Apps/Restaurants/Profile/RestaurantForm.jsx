// src/Apps/Restaurants/Profile/RestaurantForm.jsx
//
// /restaurants/publish — publish or edit the restaurant page: who we are
// (name, kind, cuisines, average price), how clients reach us (contacts shown
// or hidden, social media), where (address with an optional pin on the map,
// opening hours), how clients eat (eat in, takeaway, delivery with its fee),
// logo, cover and photos. The menu has its own page (/restaurants/menu).
// API: GET /api/restaurant/me ; PUT /api/restaurant/me (multipart "data" + "images") ; PUT /me/logo, /me/cover

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, CircularProgress, FormControlLabel, InputAdornment, Stack, Switch, TextField, Typography } from "@mui/material";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import ContactPhoneRoundedIcon from "@mui/icons-material/ContactPhoneRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import RestaurantMenuRoundedIcon from "@mui/icons-material/RestaurantMenuRounded";
import PhotoLibraryRoundedIcon from "@mui/icons-material/PhotoLibraryRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import PlaceField from "../../../Components/Places/PlaceField";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import BrandPicker from "../../../Components/Business/BrandPicker";
import ContactSettings from "../../../Components/Business/ContactSettings";
import HoursEditor from "../../../Components/Business/HoursEditor";
import { isReachable } from "../../../Components/Business/businessUtils";
import { COLOR, CUISINES, KINDS, MAX_CUISINES, MAX_IMAGES, MODES, PAYMENTS, SOCIAL_NETWORKS, cuisineLabel, kindLabel, modeLabel, paymentLabel } from "../restaurantFormat";

const asText = (value) => (value === null || value === undefined ? "" : String(value));

const EMPTY = {
    name: "",
    kind: "snack",
    cuisines: [],
    tagline: "",
    description: "",
    avgPrice: "",
    services: { dineIn: true, takeaway: true, delivery: false },
    delivery: { fee: "", minOrder: "", area: "" },
    payments: ["cash"],
    place: { city: "", address: "", lat: null, lng: null },
    hours: [],
    website: "",
    email: "",
    businessPhone: "",
    socials: Object.fromEntries(SOCIAL_NETWORKS.map((item) => [item.value, ""])),
    contactVisibility: { phone: true, whatsapp: true, email: true },
};

const fromRestaurant = (item) => ({
    ...EMPTY,
    ...item,
    avgPrice: asText(item.avgPrice),
    services: { ...EMPTY.services, ...(item.services || {}) },
    delivery: { fee: asText(item.delivery?.fee), minOrder: asText(item.delivery?.minOrder), area: item.delivery?.area || "" },
    place: { city: item.city || "", address: item.address || "", lat: item.lat ?? null, lng: item.lng ?? null },
    socials: { ...EMPTY.socials, ...(item.socials || {}) },
    contactVisibility: { ...EMPTY.contactVisibility, ...(item.contactVisibility || {}) },
});
const pickContact = ({ businessPhone, email, website, socials, contactVisibility }) => ({ businessPhone, email, website, socials, contactVisibility });

export default function RestaurantForm() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const fileInput = useRef(null);
    const [loading, setLoading] = useState(true);
    const [existing, setExisting] = useState(null);
    const [account, setAccount] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [photos, setPhotos] = useState([]);
    const [brand, setBrand] = useState({ logo: null, cover: null, removeLogo: false, removeCover: false });
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/restaurant/me")
            .then(({ data }) => {
                if (cancelled) return;
                setAccount(data.account);
                if (data.restaurant) {
                    setExisting(data.restaurant);
                    setForm(fromRestaurant(data.restaurant));
                    setPhotos((data.restaurant.images || []).map((image) => ({ key: image.filename, filename: image.filename, path: image.path })));
                } else if (data.prefill?.city) {
                    setForm((current) => ({ ...current, place: { ...current.place, city: data.prefill.city } }));
                }
            })
            .catch(() => {})
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, []);

    const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));
    const field = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
    const err = (key) => errors[key];

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const payload = new FormData();
            payload.append("data", JSON.stringify({ ...form, keepImages: photos.filter((photo) => photo.filename).map((photo) => photo.filename) }));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("images", photo.file));
            await axiosInstance.put("/restaurant/me", payload);
            for (const key of ["logo", "cover"]) {
                const removeKey = key === "logo" ? "removeLogo" : "removeCover";
                if (brand[key]) {
                    const body = new FormData();
                    body.append("image", brand[key]);
                    await axiosInstance.put(`/restaurant/me/${key}`, body);
                } else if (brand[removeKey]) {
                    await axiosInstance.put(`/restaurant/me/${key}`, { remove: true });
                }
            }
            // First time: the menu comes next.
            navigate(existing ? "/restaurants/me" : "/restaurants/menu", { state: { saved: true, first: !existing } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("restaurantApp.form.failed", "Unable to save your page."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress sx={{ color: COLOR }} /></Box>;
    const reachable = isReachable(form, account);
    const placeErrors = Object.fromEntries(Object.entries(errors).filter(([key]) => key.startsWith("place.")));

    return (
        <FormPage>
            <FormPageHeader
                icon={<AddBusinessRoundedIcon />}
                badge={t("restaurantApp.banner.badge", "Snacks & Restaurants")}
                title={existing ? t("restaurantApp.form.editTitle", "Edit your restaurant page") : t("restaurantApp.form.title", "Publish your snack or restaurant")}
                subtitle={t("restaurantApp.form.subtitle", "Clients find you by your name or your dishes, on the list and on the map, see your menu and prices and contact you to order. Free, no commission.")}
            />
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<StorefrontRoundedIcon />} title={t("restaurantApp.form.who", "Your place")} number={1}>
                <Stack spacing={2.5}>
                    <TextField required label={t("restaurantApp.form.name", "Name")} value={form.name} onChange={field("name")} error={Boolean(err("name"))} helperText={err("name")} slotProps={{ htmlInput: { maxLength: 80 } }} />
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("restaurantApp.form.kind", "You are")}</Typography>
                        <ChoiceChips options={KINDS.map((item) => ({ value: item.value, label: kindLabel(t, item.value) }))} value={form.kind} onChange={set("kind")} />
                    </Box>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t("restaurantApp.form.cuisines", "What you serve (up to {{max}})", { max: MAX_CUISINES })}</Typography>
                        {err("cuisines") && <Typography variant="caption" color="error" sx={{ display: "block", mb: 0.5 }}>{err("cuisines")}</Typography>}
                        <ChoiceChips multiple options={CUISINES.map((item) => ({ value: item.value, label: cuisineLabel(t, item.value) }))} value={form.cuisines} onChange={(values) => set("cuisines")(values.slice(0, MAX_CUISINES))} />
                    </Box>
                    <TextField label={t("restaurantApp.form.tagline", "One sentence that sums you up (optional)")} placeholder={t("restaurantApp.form.taglineHint", "e.g. The best tacos of Talborjt since 2018")} value={form.tagline} onChange={field("tagline")} slotProps={{ htmlInput: { maxLength: 120 } }} />
                    <TextField
                        required
                        multiline
                        minRows={4}
                        label={t("restaurantApp.form.description", "Present your place")}
                        placeholder={t("restaurantApp.form.descriptionHint", "Your specialities, the ingredients, the place, families welcome, terrace…")}
                        value={form.description}
                        onChange={field("description")}
                        error={Boolean(err("description"))}
                        helperText={err("description") || `${form.description.length} / 2000`}
                        slotProps={{ htmlInput: { maxLength: 2000 } }}
                    />
                    <TextField
                        type="number"
                        label={t("restaurantApp.form.avgPrice", "Average price per person (optional)")}
                        value={form.avgPrice}
                        onChange={field("avgPrice")}
                        error={Boolean(err("avgPrice"))}
                        helperText={err("avgPrice") || t("restaurantApp.form.avgPriceHint", "Clients filter by budget.")}
                        slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("restaurantApp.currency", "MAD")}</InputAdornment> } }}
                        sx={{ maxWidth: 360 }}
                    />
                </Stack>
            </FormSection>

            <FormSection icon={<ContactPhoneRoundedIcon />} title={t("restaurantApp.form.contact", "How clients order")} subtitle={t("restaurantApp.form.contactHint", "Clients call you or write to you to order. Choose what your page shows.")} number={2}>
                <ContactSettings value={form} onChange={(next) => setForm((current) => ({ ...current, ...pickContact(next) }))} account={account} errors={errors} color={COLOR} />
            </FormSection>

            <FormSection icon={<PlaceRoundedIcon />} title={t("restaurantApp.form.where", "Where and when")} number={3}>
                <Stack spacing={2.5}>
                    <PlaceField name="place" label={t("restaurantApp.form.address", "Address")} value={form.place} onChange={set("place")} errors={placeErrors} color={COLOR} addressHint={t("restaurantApp.form.addressHint", "Street, landmark. Pin it on the map (optional) so clients near you find you.")} />
                    <HoursEditor value={form.hours} onChange={set("hours")} />
                </Stack>
            </FormSection>

            <FormSection icon={<RestaurantMenuRoundedIcon />} title={t("restaurantApp.form.how", "How clients eat")} number={4}>
                <Stack spacing={2}>
                    {err("services") && <Alert severity="warning">{err("services")}</Alert>}
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                        {MODES.map((mode) => (
                            <FormControlLabel key={mode.value} control={<Switch checked={Boolean(form.services[mode.value])} onChange={(event) => set("services")({ ...form.services, [mode.value]: event.target.checked })} />} label={modeLabel(t, mode.value)} />
                        ))}
                    </Stack>
                    {form.services.delivery && (
                        <FormGrid>
                            <TextField type="number" label={t("restaurantApp.form.deliveryFee", "Delivery fee (0 = free)")} value={form.delivery.fee} onChange={(event) => set("delivery")({ ...form.delivery, fee: event.target.value })} error={Boolean(err("delivery.fee"))} helperText={err("delivery.fee")} slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("restaurantApp.currency", "MAD")}</InputAdornment> } }} />
                            <TextField type="number" label={t("restaurantApp.form.minOrder", "Minimum order (optional)")} value={form.delivery.minOrder} onChange={(event) => set("delivery")({ ...form.delivery, minOrder: event.target.value })} slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("restaurantApp.currency", "MAD")}</InputAdornment> } }} />
                            <TextField label={t("restaurantApp.form.deliveryArea", "Where you deliver (optional)")} placeholder={t("restaurantApp.form.deliveryAreaHint", "e.g. Agadir centre, Hay Salam, Dakhla")} value={form.delivery.area} onChange={(event) => set("delivery")({ ...form.delivery, area: event.target.value })} slotProps={{ htmlInput: { maxLength: 160 } }} sx={{ gridColumn: "1 / -1" }} />
                        </FormGrid>
                    )}
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("restaurantApp.form.payments", "Payment")}</Typography>
                        <ChoiceChips multiple options={PAYMENTS.map((item) => ({ value: item.value, label: paymentLabel(t, item.value) }))} value={form.payments} onChange={set("payments")} />
                    </Box>
                </Stack>
            </FormSection>

            <FormSection icon={<PhotoLibraryRoundedIcon />} title={t("restaurantApp.form.images", "Logo, cover and photos")} number={5}>
                <Stack spacing={2.5}>
                    <FormGrid>
                        <BrandPicker
                            item={form}
                            color={COLOR}
                            label={t("restaurantApp.form.logo", "Logo")}
                            hint={t("restaurantApp.form.logoHint", "Square, at least 300 × 300.")}
                            current={brand.removeLogo ? "" : existing?.logo?.path}
                            file={brand.logo}
                            onPick={(file) => setBrand((current) => ({ ...current, logo: file, removeLogo: false }))}
                            onRemove={() => setBrand((current) => ({ ...current, logo: null, removeLogo: true }))}
                        />
                        <BrandPicker
                            wide
                            color={COLOR}
                            label={t("restaurantApp.form.cover", "Cover")}
                            hint={t("restaurantApp.form.coverHint", "A wide photo of your dishes or your place (1600 × 500).")}
                            current={brand.removeCover ? "" : existing?.cover?.path}
                            file={brand.cover}
                            onPick={(file) => setBrand((current) => ({ ...current, cover: file, removeCover: false }))}
                            onRemove={() => setBrand((current) => ({ ...current, cover: null, removeCover: true }))}
                        />
                    </FormGrid>
                    <UploadDropzone
                        icon={<AddPhotoAlternateRoundedIcon />}
                        title={t("restaurantApp.form.photos", "Photos of your place and your dishes")}
                        hint={t("restaurantApp.form.photosHint", "Up to {{max}} photos (JPG, PNG, WEBP, 5 MB each). Each dish can also have its photo in the menu.", { max: MAX_IMAGES })}
                        buttonLabel={t("restaurantApp.form.addPhotos", "Add photos")}
                        disabled={photos.length >= MAX_IMAGES}
                        onClick={() => fileInput.current?.click()}
                    />
                    <input
                        ref={fileInput}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        hidden
                        onChange={(event) => {
                            const files = [...(event.target.files || [])].slice(0, MAX_IMAGES - photos.length);
                            setPhotos((current) => [...current, ...files.map((file) => ({ key: `${file.name}-${file.size}-${Math.random()}`, file }))]);
                            event.target.value = "";
                        }}
                    />
                    {err("images") && <Alert severity="error">{err("images")}</Alert>}
                    <ImagePreviewGrid
                        items={photos.map((photo) => ({ key: photo.key, src: photo.file ? URL.createObjectURL(photo.file) : getImageUrl(photo.path), alt: "" }))}
                        onRemove={(index) => setPhotos((current) => current.filter((_, position) => position !== index))}
                        removeLabel={t("business.brand.remove", "Remove")}
                    />
                </Stack>
            </FormSection>

            <FormSubmitBar
                title={existing ? t("restaurantApp.form.saveTitle", "Save your changes") : t("restaurantApp.form.publishTitle", "Ready to publish?")}
                subtitle={existing ? t("restaurantApp.form.saveHint", "Your menu is changed on its own page.") : t("restaurantApp.form.submitHint", "Your page is visible at once. Next: add your menu and prices.")}
                submitLabel={existing ? t("restaurantApp.form.save", "Save") : t("restaurantApp.form.publish", "Publish and add my menu")}
                loadingLabel={t("restaurantApp.form.saving", "Saving…")}
                loading={saving}
                disabled={!reachable}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("restaurantApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
