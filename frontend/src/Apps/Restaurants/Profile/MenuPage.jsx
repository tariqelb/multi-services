// src/Apps/Restaurants/Profile/MenuPage.jsx
//
// /restaurants/menu — the restaurant writes its menu: sections (Tacos,
// Pizzas, Drinks…), and in each one the dishes: photo, name, what is in it,
// price or sizes (Small / Large…), "Sold out today". Order with the arrows.
// Photos picked for a dish are uploaded after the menu is saved (a new dish
// gets its id then).
// API: GET /api/restaurant/me ; PUT /api/restaurant/me/menu ; PUT /me/menu/dishes/:dishId/photo

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, FormControlLabel, IconButton, InputAdornment, Paper, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";
import AddAPhotoRoundedIcon from "@mui/icons-material/AddAPhotoRounded";
import RestaurantMenuRoundedIcon from "@mui/icons-material/RestaurantMenuRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { FormPage, FormPageHeader, FormSubmitBar } from "../../../Components/ui/FormKit";
import { COLOR, MAX_DISHES, MAX_SECTIONS, MAX_SIZES, SOFT, emptyDish, emptySection, outlinedSx } from "../restaurantFormat";

const asText = (value) => (value === null || value === undefined ? "" : String(value));
const fromServer = (menu = []) =>
    menu.map((section) => ({
        key: section.id,
        id: section.id,
        name: section.name,
        dishes: section.dishes.map((dish) => ({ key: dish.id, id: dish.id, name: dish.name, description: dish.description, price: asText(dish.price), sizes: dish.sizes.map((size) => ({ name: size.name, price: asText(size.price) })), available: dish.available, photo: dish.photo })),
    }));
const filled = (dish) => dish.name.trim() || dish.price !== "";
const move = (list, index, step) => {
    const next = [...list];
    const target = index + step;
    if (target < 0 || target >= next.length) return list;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
};
const SUGGESTED = ["sandwiches", "tacos", "pizzas", "plates", "salads", "drinks", "desserts"];
const SUGGESTED_LABELS = { sandwiches: "Sandwiches", tacos: "Tacos", pizzas: "Pizzas", plates: "Plates", salads: "Salads", drinks: "Drinks", desserts: "Desserts" };

function DishEditor({ dish, onChange, onRemove, onMove, first, last, errors, prefix }) {
    const { t } = useTranslation();
    const input = useRef(null);
    const preview = dish.photoFile ? URL.createObjectURL(dish.photoFile) : !dish.removePhoto && dish.photo?.path ? getImageUrl(dish.photo.path) : "";
    const set = (patch) => onChange({ ...dish, ...patch });
    const hasSizes = dish.sizes.length > 0;
    return (
        <Paper variant="outlined" sx={{ p: { xs: 1.25, sm: 1.5 }, borderRadius: "12px", bgcolor: dish.available ? "background.paper" : "neutral.50" }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                <Box sx={{ position: "relative", flexShrink: 0 }}>
                    <Box
                        component="button"
                        type="button"
                        onClick={() => input.current?.click()}
                        aria-label={t("restaurantApp.menuEditor.photo", "Photo of the dish")}
                        sx={{ width: 72, height: 72, borderRadius: "10px", border: "1px dashed", borderColor: preview ? "transparent" : "rgba(220,38,38,.45)", bgcolor: SOFT, cursor: "pointer", p: 0, overflow: "hidden", display: "grid", placeItems: "center", color: COLOR }}
                    >
                        {preview ? <Box component="img" src={preview} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <AddAPhotoRoundedIcon />}
                    </Box>
                    {preview && (
                        <IconButton size="small" onClick={() => set({ photoFile: null, removePhoto: true })} aria-label={t("business.brand.remove", "Remove")} sx={{ position: "absolute", top: -8, insetInlineEnd: -8, bgcolor: "background.paper", boxShadow: 1, width: 22, height: 22, "&:hover": { bgcolor: "background.paper" } }}>
                            <CloseRoundedIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                    )}
                    <input
                        ref={input}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        onChange={(event) => {
                            const picked = event.target.files?.[0];
                            if (picked) set({ photoFile: picked, removePhoto: false });
                            event.target.value = "";
                        }}
                    />
                </Box>
                <Stack spacing={1.25} sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: hasSizes ? "1fr" : "minmax(0,1fr) 150px" }, gap: 1.25 }}>
                        <TextField size="small" label={t("restaurantApp.menuEditor.dishName", "Dish")} placeholder={t("restaurantApp.menuEditor.dishNameHint", "e.g. Tacos poulet")} value={dish.name} onChange={(event) => set({ name: event.target.value })} error={Boolean(errors[`${prefix}.name`])} helperText={errors[`${prefix}.name`]} slotProps={{ htmlInput: { maxLength: 80 } }} />
                        {!hasSizes && (
                            <TextField
                                size="small"
                                type="number"
                                label={t("restaurantApp.menuEditor.price", "Price")}
                                value={dish.price}
                                onChange={(event) => set({ price: event.target.value })}
                                error={Boolean(errors[`${prefix}.price`])}
                                helperText={errors[`${prefix}.price`]}
                                slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("restaurantApp.currency", "MAD")}</InputAdornment> } }}
                            />
                        )}
                    </Box>
                    <TextField size="small" multiline maxRows={3} label={t("restaurantApp.menuEditor.description", "What is in it (optional)")} placeholder={t("restaurantApp.menuEditor.descriptionHint", "e.g. Chicken, fries, cheese sauce")} value={dish.description} onChange={(event) => set({ description: event.target.value })} slotProps={{ htmlInput: { maxLength: 300 } }} />
                    {hasSizes && (
                        <Stack spacing={1}>
                            {dish.sizes.map((size, index) => (
                                <Stack key={index} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                                    <TextField size="small" label={t("restaurantApp.menuEditor.sizeName", "Size")} placeholder={t("restaurantApp.menuEditor.sizeHint", "e.g. Large")} value={size.name} onChange={(event) => set({ sizes: dish.sizes.map((item, position) => (position === index ? { ...item, name: event.target.value } : item)) })} slotProps={{ htmlInput: { maxLength: 30 } }} error={Boolean(errors[`${prefix}.sizes.${index}`])} sx={{ flex: 1 }} />
                                    <TextField
                                        size="small"
                                        type="number"
                                        label={t("restaurantApp.menuEditor.price", "Price")}
                                        value={size.price}
                                        onChange={(event) => set({ sizes: dish.sizes.map((item, position) => (position === index ? { ...item, price: event.target.value } : item)) })}
                                        error={Boolean(errors[`${prefix}.sizes.${index}`])}
                                        slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("restaurantApp.currency", "MAD")}</InputAdornment> } }}
                                        sx={{ width: 150 }}
                                    />
                                    <IconButton size="small" onClick={() => set({ sizes: dish.sizes.filter((_, position) => position !== index) })} aria-label={t("business.brand.remove", "Remove")} sx={{ mt: 0.5 }}>
                                        <CloseRoundedIcon fontSize="small" />
                                    </IconButton>
                                </Stack>
                            ))}
                        </Stack>
                    )}
                    <Stack direction="row" useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                        <Button size="small" startIcon={<AddRoundedIcon />} disabled={dish.sizes.length >= MAX_SIZES} onClick={() => set({ sizes: hasSizes ? [...dish.sizes, { name: "", price: "" }] : [{ name: "", price: dish.price }, { name: "", price: "" }] })} sx={{ color: COLOR }}>
                            {hasSizes ? t("restaurantApp.menuEditor.addSize", "Add a size") : t("restaurantApp.menuEditor.sizes", "Several sizes")}
                        </Button>
                        <FormControlLabel control={<Switch size="small" checked={!dish.available} onChange={(event) => set({ available: !event.target.checked })} />} label={<Typography variant="body2">{t("restaurantApp.menu.soldOut", "Sold out today")}</Typography>} />
                        <Box sx={{ flex: 1 }} />
                        <Tooltip title={t("restaurantApp.menuEditor.up", "Move up")}>
                            <span>
                                <IconButton size="small" disabled={first} onClick={() => onMove(-1)}>
                                    <ArrowUpwardRoundedIcon fontSize="small" />
                                </IconButton>
                            </span>
                        </Tooltip>
                        <Tooltip title={t("restaurantApp.menuEditor.down", "Move down")}>
                            <span>
                                <IconButton size="small" disabled={last} onClick={() => onMove(1)}>
                                    <ArrowDownwardRoundedIcon fontSize="small" />
                                </IconButton>
                            </span>
                        </Tooltip>
                        <Tooltip title={t("restaurantApp.menuEditor.removeDish", "Remove this dish")}>
                            <IconButton size="small" onClick={onRemove}>
                                <DeleteOutlineRoundedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </Stack>
                </Stack>
            </Stack>
        </Paper>
    );
}

export default function MenuPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [loading, setLoading] = useState(true);
    const [hasPage, setHasPage] = useState(false);
    const [sections, setSections] = useState([]);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/restaurant/me")
            .then(({ data }) => {
                if (cancelled) return;
                setHasPage(Boolean(data.restaurant));
                const menu = fromServer(data.restaurant?.menu || []);
                setSections(menu.length ? menu : [emptySection(t("restaurantApp.menuEditor.suggested.sandwiches", "Sandwiches"))]);
            })
            .catch(() => {})
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const setSection = (index, patch) => setSections((current) => current.map((section, position) => (position === index ? { ...section, ...patch } : section)));
    const setDish = (sectionIndex, dishIndex, dish) => setSection(sectionIndex, { dishes: sections[sectionIndex].dishes.map((item, position) => (position === dishIndex ? dish : item)) });
    const dishCount = sections.reduce((sum, section) => sum + section.dishes.filter(filled).length, 0);

    const save = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            // Same order as the server keeps: empty dishes are dropped before sending.
            const cleaned = sections.map((section) => ({ ...section, dishes: section.dishes.filter(filled) }));
            const payload = cleaned.map((section) => ({
                id: section.id,
                name: section.name,
                dishes: section.dishes.map((dish) => ({ id: dish.id, name: dish.name, description: dish.description, price: dish.price, sizes: dish.sizes, available: dish.available })),
            }));
            const { data } = await axiosInstance.put("/restaurant/me/menu", { menu: payload });
            // Photos: after the dishes have their ids.
            const jobs = [];
            cleaned.forEach((section, sectionIndex) =>
                section.dishes.forEach((dish, dishIndex) => {
                    const id = data.menu[sectionIndex]?.dishes[dishIndex]?.id;
                    if (!id) return;
                    if (dish.photoFile) {
                        const body = new FormData();
                        body.append("image", dish.photoFile);
                        jobs.push(axiosInstance.put(`/restaurant/me/menu/dishes/${id}/photo`, body));
                    } else if (dish.removePhoto && dish.photo?.path) {
                        jobs.push(axiosInstance.put(`/restaurant/me/menu/dishes/${id}/photo`, { remove: true }));
                    }
                })
            );
            const results = await Promise.allSettled(jobs);
            if (results.some((result) => result.status === "rejected")) {
                setMessage(t("restaurantApp.menuEditor.photoFailed", "The menu is saved, but some photos could not be uploaded (5 MB at most each)."));
                const { data: fresh } = await axiosInstance.get("/restaurant/me");
                setSections(fromServer(fresh.restaurant?.menu || []));
                return;
            }
            navigate("/restaurants/me", { state: { menuSaved: true } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("restaurantApp.menuEditor.failed", "Unable to save your menu."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress sx={{ color: COLOR }} /></Box>;
    if (!hasPage) {
        return (
            <FormPage>
                <Alert severity="info" action={<Button color="inherit" onClick={() => navigate("/restaurants/publish")}>{t("restaurantApp.banner.publish", "Publish my restaurant")}</Button>}>
                    {t("restaurantApp.menuEditor.noPage", "Publish your restaurant page first, then add your menu.")}
                </Alert>
            </FormPage>
        );
    }
    const usedNames = new Set(sections.map((section) => section.name.trim().toLowerCase()));

    return (
        <FormPage>
            <FormPageHeader
                icon={<RestaurantMenuRoundedIcon />}
                badge={t("restaurantApp.banner.badge", "Snacks & Restaurants")}
                title={t("restaurantApp.menuEditor.title", "Your menu")}
                subtitle={t("restaurantApp.menuEditor.subtitle", "Clients search by dish and compare prices: name each dish clearly and keep the prices up to date. Switch “Sold out today” instead of removing a dish.")}
            />
            {location.state?.first && <Alert severity="success" sx={{ mb: 2 }}>{t("restaurantApp.menuEditor.published", "Your page is published! Now add your menu.")}</Alert>}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}
            {errors.menu && <Alert severity="error" sx={{ mb: 2 }}>{errors.menu}</Alert>}

            <Stack spacing={2.5}>
                {sections.map((section, sectionIndex) => (
                    <Paper key={section.key} variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 }, borderRadius: "18px", borderTop: `4px solid ${COLOR}` }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start", mb: 2 }}>
                            <TextField
                                label={t("restaurantApp.menuEditor.section", "Section")}
                                placeholder={t("restaurantApp.menuEditor.sectionHint", "e.g. Tacos, Pizzas, Drinks")}
                                value={section.name}
                                onChange={(event) => setSection(sectionIndex, { name: event.target.value })}
                                error={Boolean(errors[`menu.${sectionIndex}.name`])}
                                helperText={errors[`menu.${sectionIndex}.name`]}
                                slotProps={{ htmlInput: { maxLength: 60 } }}
                                sx={{ flex: 1, "& input": { fontWeight: 800 } }}
                            />
                            <IconButton disabled={!sectionIndex} onClick={() => setSections((current) => move(current, sectionIndex, -1))} aria-label={t("restaurantApp.menuEditor.up", "Move up")}>
                                <ArrowUpwardRoundedIcon />
                            </IconButton>
                            <IconButton disabled={sectionIndex === sections.length - 1} onClick={() => setSections((current) => move(current, sectionIndex, 1))} aria-label={t("restaurantApp.menuEditor.down", "Move down")}>
                                <ArrowDownwardRoundedIcon />
                            </IconButton>
                            <Tooltip title={t("restaurantApp.menuEditor.removeSection", "Remove this section and its dishes")}>
                                <IconButton onClick={() => setSections((current) => current.filter((_, position) => position !== sectionIndex))}>
                                    <DeleteOutlineRoundedIcon />
                                </IconButton>
                            </Tooltip>
                        </Stack>
                        <Stack spacing={1.25}>
                            {section.dishes.map((dish, dishIndex) => (
                                <DishEditor
                                    key={dish.key}
                                    dish={dish}
                                    prefix={`menu.${sectionIndex}.dishes.${dishIndex}`}
                                    errors={errors}
                                    first={!dishIndex}
                                    last={dishIndex === section.dishes.length - 1}
                                    onChange={(next) => setDish(sectionIndex, dishIndex, next)}
                                    onRemove={() => setSection(sectionIndex, { dishes: section.dishes.filter((_, position) => position !== dishIndex) })}
                                    onMove={(step) => setSection(sectionIndex, { dishes: move(section.dishes, dishIndex, step) })}
                                />
                            ))}
                            <Box>
                                <Button variant="outlined" startIcon={<AddRoundedIcon />} disabled={dishCount >= MAX_DISHES} onClick={() => setSection(sectionIndex, { dishes: [...section.dishes, emptyDish()] })} sx={outlinedSx}>
                                    {t("restaurantApp.menuEditor.addDish", "Add a dish")}
                                </Button>
                            </Box>
                        </Stack>
                    </Paper>
                ))}

                <Paper variant="outlined" sx={{ p: 2, borderRadius: "18px", borderStyle: "dashed" }}>
                    <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("restaurantApp.menuEditor.newSection", "Add a section")}</Typography>
                    <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                        {SUGGESTED.map((key) => t(`restaurantApp.menuEditor.suggested.${key}`, SUGGESTED_LABELS[key]))
                            .filter((name) => !usedNames.has(name.toLowerCase()))
                            .map((name) => (
                                <Chip key={name} clickable icon={<AddRoundedIcon />} label={name} disabled={sections.length >= MAX_SECTIONS} onClick={() => setSections((current) => [...current, emptySection(name)])} sx={{ fontWeight: 600 }} />
                            ))}
                        <Chip clickable icon={<AddRoundedIcon />} label={t("restaurantApp.menuEditor.other", "Other…")} disabled={sections.length >= MAX_SECTIONS} onClick={() => setSections((current) => [...current, emptySection("")])} sx={{ fontWeight: 600, bgcolor: SOFT, color: COLOR }} />
                    </Stack>
                </Paper>
            </Stack>

            <FormSubmitBar
                title={t("restaurantApp.menuEditor.saveTitle", "{{count}} dishes", { count: dishCount })}
                subtitle={t("restaurantApp.menuEditor.saveHint", "The menu shows on your page as soon as you save.")}
                submitLabel={t("restaurantApp.menuEditor.save", "Save the menu")}
                loadingLabel={t("restaurantApp.form.saving", "Saving…")}
                loading={saving}
                onSubmit={save}
                onCancel={() => navigate("/restaurants/me")}
                cancelLabel={t("restaurantApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
