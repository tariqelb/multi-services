// src/Apps/Restaurants/Profile/MyRestaurantPage.jsx
//
// /restaurants/me — the dashboard of my restaurant page: visibility, figures
// (views, contact clicks, rating, saves), the menu, and the clients who
// contacted me from the page: "Served" lets them rate me, "Not a client"
// removes them. Then reviews, photos and news (portfolio), deleting the page.
// Without a page: what Snacks & Restaurants offers and "Publish my restaurant".
// API: /api/restaurant/me, /me/summary, /me/visibility, /me/clients, /me/clients/:id/served|dismiss

import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Switch, Tab, Tabs, Typography } from "@mui/material";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";
import TouchAppRoundedIcon from "@mui/icons-material/TouchAppRounded";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import RestaurantMenuRoundedIcon from "@mui/icons-material/RestaurantMenuRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PortfolioSection from "../../../Components/Profile/Portfolio/PortfolioSection";
import RestaurantLogo from "../Components/RestaurantLogo";
import { COLOR, cityName, cuisineLabel, filledSx, formatDate, formatNumber, langOf, outlinedSx } from "../restaurantFormat";
import ShareButton from "../../../Components/Share/ShareButton";

const CHANNEL_LABELS = { call: "Called", whatsapp: "WhatsApp", email: "Email", website: "Website", social: "Social media" };

function Tile({ icon, label, value, hint, color = COLOR }) {
    return (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: "14px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", color }}>
                {icon}
                <Typography variant="body2" sx={{ fontWeight: 700, color: "text.secondary" }}>{label}</Typography>
            </Stack>
            <Typography sx={{ fontWeight: 900, fontSize: "1.6rem", mt: 0.5 }}>{value}</Typography>
            {hint && <Typography variant="caption" sx={{ color: "text.secondary" }}>{hint}</Typography>}
        </Paper>
    );
}

function Clients({ onChanged }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [tab, setTab] = useState("waiting");
    const [state, setState] = useState({ loading: true, clients: [], error: "" });
    const [busy, setBusy] = useState("");

    const load = useCallback(async (which) => {
        try {
            const { data } = await axiosInstance.get("/restaurant/me/clients", { params: { tab: which } });
            setState({ loading: false, clients: data.clients || [], error: "" });
        } catch (requestError) {
            setState({ loading: false, clients: [], error: requestError.response?.data?.message || t("restaurantApp.clients.failed", "Unable to load your clients.") });
        }
    }, [t]);

    useEffect(() => {
        (async () => {
            await load(tab);
        })();
    }, [load, tab]);

    const act = async (visit, action) => {
        try {
            setBusy(visit.id);
            await axiosInstance.post(`/restaurant/me/clients/${visit.id}/${action}`);
            setState((current) => ({ ...current, clients: current.clients.filter((item) => item.id !== visit.id) }));
            onChanged?.();
        } catch (requestError) {
            setState((current) => ({ ...current, error: requestError.response?.data?.message || t("restaurantApp.clients.failed", "Unable to load your clients.") }));
        } finally {
            setBusy("");
        }
    };

    return (
        <Stack spacing={1.5}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("restaurantApp.clients.text", "Signed-in clients who called you or wrote to you from your page. Tap “Served” once you served their order: they can then rate you. Only these clients can write a review.")}
            </Typography>
            <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ minHeight: 40, "& .MuiTab-root": { minHeight: 40 }, "& .Mui-selected": { color: `${COLOR} !important` }, "& .MuiTabs-indicator": { bgcolor: COLOR } }}>
                <Tab value="waiting" label={t("restaurantApp.clients.waiting", "To confirm")} />
                <Tab value="served" label={t("restaurantApp.clients.served", "Served")} />
            </Tabs>
            {state.error && <Alert severity="error">{state.error}</Alert>}
            {state.loading && <CircularProgress size={22} sx={{ color: COLOR }} />}
            {!state.loading && !state.clients.length && (
                <Typography variant="body2" sx={{ color: "text.secondary", py: 2, textAlign: "center" }}>
                    {tab === "waiting" ? t("restaurantApp.clients.noneWaiting", "No client to confirm. They appear here when they contact you from your page.") : t("restaurantApp.clients.noneServed", "No served client yet.")}
                </Typography>
            )}
            {state.clients.map((visit) => (
                <Stack key={visit.id} direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ alignItems: { sm: "center" }, p: 1.25, borderRadius: "12px", border: "1px solid", borderColor: "divider" }}>
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", flex: 1, minWidth: 0 }}>
                        <Avatar src={visit.client?.profileImage ? getImageUrl(visit.client.profileImage) : undefined} sx={{ width: 38, height: 38 }}>{visit.client?.firstName?.charAt(0)}</Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 700 }} noWrap>{[visit.client?.firstName, visit.client?.lastName].filter(Boolean).join(" ") || "—"}</Typography>
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                {[visit.channel ? t(`restaurantApp.clients.channels.${visit.channel}`, CHANNEL_LABELS[visit.channel] || visit.channel) : "", formatDate(tab === "served" ? visit.servedAt : visit.contactedAt, lang)].filter(Boolean).join(" · ")}
                            </Typography>
                        </Box>
                    </Stack>
                    {tab === "waiting" ? (
                        <Stack direction="row" spacing={1}>
                            <Button size="small" variant="contained" startIcon={<CheckRoundedIcon />} disabled={busy === visit.id} onClick={() => act(visit, "served")} sx={filledSx}>
                                {t("restaurantApp.clients.markServed", "Served")}
                            </Button>
                            <Button size="small" color="inherit" disabled={busy === visit.id} onClick={() => act(visit, "dismiss")}>
                                {t("restaurantApp.clients.dismiss", "Not a client")}
                            </Button>
                        </Stack>
                    ) : (
                        <Chip size="small" color={visit.rated ? "success" : "default"} label={visit.rated ? t("restaurantApp.clients.rated", "Rated you") : t("restaurantApp.clients.notRated", "Not rated yet")} />
                    )}
                </Stack>
            ))}
        </Stack>
    );
}

function NoRestaurant() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: "20px", textAlign: "center", background: "linear-gradient(180deg, var(--ms-FEF2F2), var(--ms-FFFFFF))" }}>
            <AddBusinessRoundedIcon sx={{ fontSize: 56, color: COLOR }} />
            <Typography variant="h5" sx={{ fontWeight: 900, mt: 1 }}>{t("restaurantApp.me.none", "Your snack or restaurant is not on MultiServices yet")}</Typography>
            <Typography sx={{ color: "text.secondary", mt: 1, maxWidth: 560, mx: "auto" }}>
                {t("restaurantApp.me.noneText", "Publish its page for free: your menu and prices, your address on the map, your hours, your contacts and social media. Clients find you and call you to order.")}
            </Typography>
            <Button variant="contained" size="large" startIcon={<AddBusinessRoundedIcon />} sx={{ mt: 2.5, ...filledSx }} onClick={() => navigate("/restaurants/publish")}>
                {t("restaurantApp.banner.publish", "Publish my restaurant")}
            </Button>
        </Paper>
    );
}

export default function MyRestaurantPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const location = useLocation();
    const [state, setState] = useState({ loading: true, restaurant: null });
    const [summary, setSummary] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [notice, setNotice] = useState(location.state?.saved ? t("restaurantApp.me.saved", "Your page is saved.") : location.state?.menuSaved ? t("restaurantApp.me.menuSaved", "Your menu is saved.") : "");

    const load = useCallback(async () => {
        try {
            const [{ data }, summaryResponse] = await Promise.all([axiosInstance.get("/restaurant/me"), axiosInstance.get("/restaurant/me/summary").catch(() => ({ data: null }))]);
            setState({ loading: false, restaurant: data.restaurant });
            setSummary(summaryResponse.data);
        } catch {
            setState((current) => ({ ...current, loading: false }));
        }
    }, []);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    if (state.loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress sx={{ color: COLOR }} /></Box>;
    const { restaurant } = state;
    const counts = summary?.counts || {};
    const dishes = (restaurant?.menu || []).flatMap((section) => section.dishes);
    const soldOut = dishes.filter((dish) => !dish.available).length;

    const setVisible = async (visible) => {
        try {
            await axiosInstance.patch("/restaurant/me/visibility", { status: visible ? "active" : "hidden" });
            setState((current) => ({ ...current, restaurant: { ...current.restaurant, status: visible ? "active" : "hidden" } }));
        } catch (requestError) {
            setNotice(requestError.response?.data?.message || "");
        }
    };
    const remove = async () => {
        await axiosInstance.delete("/restaurant/me").catch(() => {});
        setConfirmDelete(false);
        navigate("/restaurants");
    };

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <Stack spacing={2.5}>
                {notice && <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert>}
                <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap" }}>
                    <Button variant="outlined" startIcon={<BookmarkRoundedIcon />} onClick={() => navigate("/restaurants/saved")} sx={outlinedSx}>
                        {t("restaurantApp.me.savedRestaurants", "Saved restaurants ({{count}})", { count: counts.saved || 0 })}
                    </Button>
                    <Button variant="outlined" startIcon={<StarRoundedIcon />} onClick={() => navigate("/restaurants/reviews")} sx={outlinedSx}>
                        {t("restaurantApp.nav.reviews", "Reviews")}
                    </Button>
                </Stack>

                {!restaurant ? (
                    <NoRestaurant />
                ) : (
                    <>
                        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "20px" }}>
                            <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: { md: "center" } }}>
                                <RestaurantLogo restaurant={restaurant} size={72} />
                                <Box sx={{ flex: 1, minWidth: { xs: 0, md: 240 } }}>
                                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                        <Typography variant="h5" sx={{ fontWeight: 900 }}>{restaurant.name}</Typography>
                                        {restaurant.status === "blocked" && <Chip color="error" label={t("restaurantApp.me.blocked", "Blocked by the team")} />}
                                    </Stack>
                                    <Typography sx={{ color: COLOR, fontWeight: 700 }}>{[...(restaurant.cuisines || []).slice(0, 3).map((item) => cuisineLabel(t, item)), cityName(restaurant.city, lang)].join(" · ")}</Typography>
                                </Box>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", flexShrink: 1, minWidth: 0 }}>
                                    {restaurant.status !== "blocked" && (
                                        <Stack direction="row" sx={{ alignItems: "center" }}>
                                            <Switch checked={restaurant.status === "active"} onChange={(event) => setVisible(event.target.checked)} color="error" />
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{restaurant.status === "active" ? t("restaurantApp.me.visible", "Visible") : t("restaurantApp.me.hidden", "Hidden")}</Typography>
                                        </Stack>
                                    )}
                                    <Button variant="outlined" startIcon={<VisibilityRoundedIcon />} onClick={() => navigate(`/restaurants/${restaurant.id}`)} sx={outlinedSx}>{t("restaurantApp.me.view", "View my page")}</Button>
                                    <ShareButton type="restaurant" id={restaurant.id} title={restaurant.name} label={t("share.myPage", "Share my page")} color={COLOR} />
                                    <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/restaurants/publish")} sx={filledSx}>{t("restaurantApp.me.edit", "Edit the page")}</Button>
                                </Stack>
                            </Stack>
                        </Paper>

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.5 }}>
                            <Tile icon={<VisibilityRoundedIcon />} label={t("restaurantApp.me.views", "Page views")} value={formatNumber(restaurant.views, lang)} color="#6366F1" />
                            <Tile icon={<TouchAppRoundedIcon />} label={t("restaurantApp.me.contacts", "Contact clicks")} value={formatNumber(restaurant.contactClicks, lang)} hint={t("restaurantApp.me.contactsHint", "Call, WhatsApp, email, site, social media")} color="#16A34A" />
                            <Tile icon={<StarRoundedIcon />} label={t("restaurantApp.me.rating", "Rating")} value={restaurant.rating?.count ? Number(restaurant.rating.average).toFixed(1) : "—"} hint={t("restaurantApp.me.ratingCount", "{{count}} reviews", { count: restaurant.rating?.count || 0 })} color="#F59E0B" />
                            <Tile icon={<BookmarkRoundedIcon />} label={t("restaurantApp.me.saves", "Saved by clients")} value={formatNumber(restaurant.saves, lang)} color="#CA8A04" />
                        </Box>

                        {restaurant.lat == null && (
                            <Alert severity="info" icon={<MapRoundedIcon />} action={<Button color="inherit" size="small" onClick={() => navigate("/restaurants/publish")}>{t("restaurantApp.me.addPin", "Add it")}</Button>}>
                                {t("restaurantApp.me.noPin", "Your address is not on the map: pin it so clients near you find you on the map.")}
                            </Alert>
                        )}

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "5fr 7fr" }, gap: 2, alignItems: "start" }}>
                            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                                    <RestaurantMenuRoundedIcon sx={{ color: COLOR }} />
                                    <Typography sx={{ fontWeight: 800, flex: 1 }}>{t("restaurantApp.me.menu", "Your menu")}</Typography>
                                </Stack>
                                <Typography sx={{ fontWeight: 900, fontSize: "1.4rem" }}>{t("restaurantApp.me.dishes", "{{count}} dishes", { count: dishes.length })}</Typography>
                                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                                    {dishes.length
                                        ? [t("restaurantApp.me.sections", "{{count}} sections", { count: (restaurant.menu || []).length }), soldOut ? t("restaurantApp.me.soldOut", "{{count}} sold out today", { count: soldOut }) : ""].filter(Boolean).join(" · ")
                                        : t("restaurantApp.me.noMenu", "Add your dishes and prices: clients search by dish.")}
                                </Typography>
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/restaurants/menu")} sx={filledSx}>
                                    {dishes.length ? t("restaurantApp.me.editMenu", "Edit the menu") : t("restaurantApp.me.addMenu", "Add my menu")}
                                </Button>
                            </Paper>
                            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                                    <PeopleAltRoundedIcon sx={{ color: COLOR }} />
                                    <Typography sx={{ fontWeight: 800, flex: 1 }}>{t("restaurantApp.clients.title", "Clients who contacted you")}</Typography>
                                    {counts.waitingClients > 0 && <Chip size="small" label={counts.waitingClients} sx={{ bgcolor: COLOR, color: "#fff", fontWeight: 800 }} />}
                                </Stack>
                                <Clients onChanged={load} />
                            </Paper>
                        </Box>

                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("restaurantApp.details.tabs.work", "Photos and news")}</Typography>
                            <PortfolioSection api="/restaurant/portfolio" mine />
                        </Paper>

                        <Box>
                            <Button color="error" onClick={() => setConfirmDelete(true)}>{t("restaurantApp.me.delete", "Delete my restaurant page")}</Button>
                        </Box>
                    </>
                )}
            </Stack>
            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
                <DialogTitle sx={{ fontWeight: 800 }}>{t("restaurantApp.me.deleteTitle", "Delete your restaurant page?")}</DialogTitle>
                <DialogContent>
                    <Typography>{t("restaurantApp.me.deleteText", "The page, its menu, photos and the saves of clients are removed. The reviews stay.")}</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("restaurantApp.actions.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" onClick={remove}>{t("restaurantApp.me.deleteConfirm", "Delete")}</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
