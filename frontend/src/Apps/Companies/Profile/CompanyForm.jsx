// src/Apps/Companies/Profile/CompanyForm.jsx
//
// /services-companies/publish — publish or edit the company page: who we
// are, the contacts shown or hidden and the social media, where (addresses,
// each one optionally pinned on the map, opening hours), the services and
// prices, logo, cover and photos. At least one way to reach the company
// must be shown.
// API: GET /api/company/me ; PUT /api/company/me (multipart "data" + "images") ; PUT /me/logo, /me/cover

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, IconButton, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import ContactPhoneRoundedIcon from "@mui/icons-material/ContactPhoneRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import ListAltRoundedIcon from "@mui/icons-material/ListAltRounded";
import PhotoLibraryRoundedIcon from "@mui/icons-material/PhotoLibraryRounded";
import AddPhotoAlternateRoundedIcon from "@mui/icons-material/AddPhotoAlternateRounded";
import AddLocationAltRoundedIcon from "@mui/icons-material/AddLocationAltRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import moroccanCities from "../../../data/moroccanCities";
import PlaceField from "../../../Components/Places/PlaceField";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar, ImagePreviewGrid, UploadDropzone } from "../../../Components/ui/FormKit";
import HoursEditor from "../../../Components/Business/HoursEditor";
import ServicesEditor from "../Components/ServicesEditor";
import BrandPicker from "../../../Components/Business/BrandPicker";
import ContactSettings from "../../../Components/Business/ContactSettings";
import { isReachable } from "../../../Components/Business/businessUtils";
import {
    AREAS,
    CATEGORIES,
    COLOR,
    KINDS,
    LANGUAGES,
    MAX_BRANCHES,
    MAX_IMAGES,
    SOCIAL_NETWORKS,
    TEAM_SIZES,
    areaLabel,
    categoryLabel,
    emptyBranch,
    emptyService,
    kindLabel,
    langOf,
    languageLabel,
    teamSizeLabel,
} from "../companyFormat";

const EMPTY = {
    name: "",
    kind: "company",
    category: "",
    subServices: [],
    tagline: "",
    description: "",
    foundedYear: "",
    teamSize: "",
    languages: ["ar", "fr"],
    serviceArea: "city",
    serviceCities: [],
    website: "",
    email: "",
    businessPhone: "",
    socials: Object.fromEntries(SOCIAL_NETWORKS.map((item) => [item.value, ""])),
    contactVisibility: { phone: true, whatsapp: true, email: true },
    branches: [emptyBranch()],
    services: [emptyService()],
};

const pickContact = ({ businessPhone, email, website, socials, contactVisibility }) => ({ businessPhone, email, website, socials, contactVisibility });

const fromCompany = (company) => ({
    ...EMPTY,
    ...company,
    foundedYear: company.foundedYear ?? "",
    socials: { ...EMPTY.socials, ...(company.socials || {}) },
    branches: company.branches?.length ? company.branches.map((branch) => ({ ...emptyBranch(), ...branch })) : [emptyBranch(company.baseCity)],
    contactVisibility: { ...EMPTY.contactVisibility, ...(company.contactVisibility || {}) },
    services: (company.services || []).map((service) => ({ ...emptyService(), ...service, price: service.price ?? "" })),
});


export default function CompanyForm() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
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
            .get("/company/me")
            .then(({ data }) => {
                if (cancelled) return;
                setAccount(data.account);
                if (data.company) {
                    setExisting(data.company);
                    setForm(fromCompany(data.company));
                    setPhotos((data.company.images || []).map((image) => ({ key: image.filename, filename: image.filename, path: image.path })));
                } else if (data.prefill?.city) {
                    setForm((current) => ({ ...current, branches: [emptyBranch(data.prefill.city)] }));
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
    const setBranch = (index, value) => setForm((current) => ({ ...current, branches: current.branches.map((branch, position) => (position === index ? value : branch)) }));
    const err = (key) => errors[key];

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const payload = new FormData();
            const data = {
                ...form,
                foundedYear: form.foundedYear === "" ? null : form.foundedYear,
                services: form.services.filter((service) => service.title.trim() || service.price !== ""),
                keepImages: photos.filter((photo) => photo.filename).map((photo) => photo.filename),
            };
            payload.append("data", JSON.stringify(data));
            photos.filter((photo) => photo.file).forEach((photo) => payload.append("images", photo.file));
            await axiosInstance.put("/company/me", payload);
            // Logo and cover after the page exists.
            for (const key of ["logo", "cover"]) {
                const removeKey = key === "logo" ? "removeLogo" : "removeCover";
                if (brand[key]) {
                    const body = new FormData();
                    body.append("image", brand[key]);
                    await axiosInstance.put(`/company/me/${key}`, body);
                } else if (brand[removeKey]) {
                    await axiosInstance.put(`/company/me/${key}`, { remove: true });
                }
            }
            navigate("/services-companies/me", { state: { saved: true } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("companyApp.form.failed", "Unable to save your page."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress color="secondary" /></Box>;
    // At least one way to reach (the server checks it again).
    const reachable = isReachable(form, account);

    return (
        <FormPage>
            <FormPageHeader
                icon={<AddBusinessRoundedIcon />}
                badge={t("companyApp.banner.badge", "Services & Companies")}
                title={existing ? t("companyApp.form.editTitle", "Edit your company page") : t("companyApp.form.title", "Publish your company or agency")}
                subtitle={t("companyApp.form.subtitle", "Clients find you by your name or your services, on the list and on the map, see your work and contact you directly. Free, no commission.")}
            />
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<BusinessRoundedIcon />} title={t("companyApp.form.who", "Who you are")} number={1}>
                <Stack spacing={2.5}>
                    <FormGrid>
                        <TextField required label={t("companyApp.form.name", "Company name")} value={form.name} onChange={field("name")} error={Boolean(err("name"))} helperText={err("name")} slotProps={{ htmlInput: { maxLength: 80 } }} />
                        <TextField select required label={t("companyApp.form.category", "What you do")} value={form.category} onChange={field("category")} error={Boolean(err("category"))} helperText={err("category")}>
                            {CATEGORIES.map((item) => (
                                <MenuItem key={item.value} value={item.value}>{categoryLabel(t, item.value)}</MenuItem>
                            ))}
                        </TextField>
                    </FormGrid>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("companyApp.form.kind", "You are")}</Typography>
                        <ChoiceChips options={KINDS.map((item) => ({ value: item.value, label: kindLabel(t, item.value) }))} value={form.kind} onChange={set("kind")} />
                    </Box>
                    <Autocomplete
                        multiple
                        freeSolo
                        options={[]}
                        value={form.subServices}
                        onChange={(_, values) => set("subServices")(values.map((value) => String(value).trim()).filter(Boolean).slice(0, 12))}
                        renderValue={(values, getItemProps) => values.map((option, index) => <Chip {...getItemProps({ index })} key={option} label={option} size="small" />)}
                        renderInput={(props) => <TextField {...props} label={t("companyApp.form.subServices", "Specialities (press Enter after each)")} placeholder={t("companyApp.form.subServicesHint", "e.g. offices, after-work cleaning, carpets")} />}
                    />
                    <TextField label={t("companyApp.form.tagline", "One sentence that sums you up (optional)")} value={form.tagline} onChange={field("tagline")} slotProps={{ htmlInput: { maxLength: 120 } }} />
                    <TextField
                        required
                        multiline
                        minRows={5}
                        label={t("companyApp.form.description", "Present your company")}
                        placeholder={t("companyApp.form.descriptionHint", "What you do, for whom, since when, how you work, what makes you different…")}
                        value={form.description}
                        onChange={field("description")}
                        error={Boolean(err("description"))}
                        helperText={err("description") || `${form.description.length} / 3000`}
                        slotProps={{ htmlInput: { maxLength: 3000 } }}
                    />
                    <FormGrid>
                        <TextField type="number" label={t("companyApp.form.foundedYear", "Founded in (optional)")} value={form.foundedYear} onChange={field("foundedYear")} error={Boolean(err("foundedYear"))} helperText={err("foundedYear")} />
                        <TextField select label={t("companyApp.form.teamSize", "Team size (optional)")} value={form.teamSize} onChange={field("teamSize")}>
                            <MenuItem value="">—</MenuItem>
                            {TEAM_SIZES.map((value) => (
                                <MenuItem key={value} value={value}>{teamSizeLabel(t, value)}</MenuItem>
                            ))}
                        </TextField>
                    </FormGrid>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("companyApp.form.languages", "Languages spoken with clients")}</Typography>
                        <ChoiceChips multiple options={LANGUAGES.map((item) => ({ value: item.value, label: languageLabel(t, item.value) }))} value={form.languages} onChange={set("languages")} />
                    </Box>
                </Stack>
            </FormSection>

            <FormSection icon={<ContactPhoneRoundedIcon />} title={t("companyApp.form.contact", "How clients reach you")} subtitle={t("companyApp.form.contactHint", "Choose what your page shows. Show at least one way to reach you.")} number={2}>
                <ContactSettings value={form} onChange={(next) => setForm((current) => ({ ...current, ...pickContact(next) }))} account={account} errors={errors} color={COLOR} />
            </FormSection>

            <FormSection icon={<PlaceRoundedIcon />} title={t("companyApp.form.where", "Where you are and where you work")} number={3}>
                <Stack spacing={2.5}>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("companyApp.form.area", "You work")}</Typography>
                        <ChoiceChips options={AREAS.map((item) => ({ value: item.value, label: areaLabel(t, item.value) }))} value={form.serviceArea} onChange={set("serviceArea")} />
                    </Box>
                    {form.serviceArea === "region" && (
                        <Autocomplete
                            multiple
                            options={moroccanCities}
                            value={moroccanCities.filter((city) => form.serviceCities.includes(city.en))}
                            onChange={(_, values) => set("serviceCities")(values.map((city) => city.en).slice(0, 20))}
                            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} label={t("companyApp.form.serviceCities", "The other cities where you work")} />}
                        />
                    )}
                    {form.branches.map((branch, index) => (
                        <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "14px" }}>
                            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
                                <Typography sx={{ fontWeight: 800 }}>{index ? t("companyApp.details.branch", "Branch {{number}}", { number: index + 1 }) : t("companyApp.details.mainBranch", "Main address")}</Typography>
                                {index > 0 && (
                                    <IconButton size="small" onClick={() => set("branches")(form.branches.filter((_, position) => position !== index))} aria-label={t("companyApp.form.remove", "Remove")}>
                                        <DeleteOutlineRoundedIcon fontSize="small" />
                                    </IconButton>
                                )}
                            </Stack>
                            <Stack spacing={2}>
                                <PlaceField name={`branches.${index}`} label={t("companyApp.form.address", "Address")} value={branch} onChange={(value) => setBranch(index, value)} errors={errors} color={COLOR} addressHint={t("companyApp.form.addressHint", "Street, building, landmark. Pin it on the map (optional) so clients find you on the map.")} />
                                <FormGrid>
                                    <TextField size="small" label={t("companyApp.form.branchName", "Name of this place (optional)")} placeholder={t("companyApp.form.branchNameHint", "e.g. Showroom, Office Talborjt")} value={branch.name} onChange={(event) => setBranch(index, { ...branch, name: event.target.value })} slotProps={{ htmlInput: { maxLength: 60 } }} />
                                    <TextField size="small" type="tel" label={t("companyApp.form.branchPhone", "Phone of this place (optional)")} value={branch.phone} onChange={(event) => setBranch(index, { ...branch, phone: event.target.value })} slotProps={{ htmlInput: { maxLength: 20, dir: "ltr" } }} />
                                </FormGrid>
                                <HoursEditor value={branch.hours} onChange={(hours) => setBranch(index, { ...branch, hours })} />
                            </Stack>
                        </Paper>
                    ))}
                    <Box>
                        <Button variant="outlined" color="secondary" startIcon={<AddLocationAltRoundedIcon />} disabled={form.branches.length >= MAX_BRANCHES} onClick={() => set("branches")([...form.branches, emptyBranch(form.branches[0]?.city || "")])}>
                            {t("companyApp.form.addBranch", "Add another address")}
                        </Button>
                    </Box>
                </Stack>
            </FormSection>

            <FormSection icon={<ListAltRoundedIcon />} title={t("companyApp.form.catalogue", "Your services and prices")} subtitle={t("companyApp.form.catalogueHint", "Clients search by service: name each one. A price is optional: give a price, a “from” price, or “on request”.")} number={4}>
                <ServicesEditor value={form.services} onChange={set("services")} errors={errors} />
            </FormSection>

            <FormSection icon={<PhotoLibraryRoundedIcon />} title={t("companyApp.form.images", "Logo, cover and photos")} number={5}>
                <Stack spacing={2.5}>
                    <FormGrid>
                        <BrandPicker
                            item={form}
                            color={COLOR}
                            label={t("companyApp.form.logo", "Logo")}
                            hint={t("companyApp.form.logoHint", "Square, at least 300 × 300.")}
                            current={brand.removeLogo ? "" : existing?.logo?.path}
                            file={brand.logo}
                            onPick={(file) => setBrand((current) => ({ ...current, logo: file, removeLogo: false }))}
                            onRemove={() => setBrand((current) => ({ ...current, logo: null, removeLogo: true }))}
                        />
                        <BrandPicker
                            wide
                            color={COLOR}
                            label={t("companyApp.form.cover", "Cover")}
                            hint={t("companyApp.form.coverHint", "Wide photo of your place or your work (1600 × 500).")}
                            current={brand.removeCover ? "" : existing?.cover?.path}
                            file={brand.cover}
                            onPick={(file) => setBrand((current) => ({ ...current, cover: file, removeCover: false }))}
                            onRemove={() => setBrand((current) => ({ ...current, cover: null, removeCover: true }))}
                        />
                    </FormGrid>
                    <UploadDropzone
                        icon={<AddPhotoAlternateRoundedIcon />}
                        title={t("companyApp.form.photos", "Photos of your place, team and work")}
                        hint={t("companyApp.form.photosHint", "Up to {{max}} photos (JPG, PNG, WEBP, 5 MB each). Projects go in “Our work” after publishing.", { max: MAX_IMAGES })}
                        buttonLabel={t("companyApp.form.addPhotos", "Add photos")}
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
                        removeLabel={t("companyApp.form.remove", "Remove")}
                    />
                </Stack>
            </FormSection>

            <FormSubmitBar
                title={existing ? t("companyApp.form.saveTitle", "Save your changes") : t("companyApp.form.publishTitle", "Ready to publish?")}
                subtitle={t("companyApp.form.submitHint", "Your page is visible at once. You can ask for the “Verified business” badge from your dashboard.")}
                submitLabel={existing ? t("companyApp.form.save", "Save") : t("companyApp.form.publish", "Publish my page")}
                loadingLabel={t("companyApp.form.saving", "Saving…")}
                loading={saving}
                disabled={!reachable}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("companyApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
