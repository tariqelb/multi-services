// src/Apps/Restaurants/Profile/RestaurantDetailsPage.jsx
//
// /restaurants/:id — the page of a snack or restaurant: cover, logo, name,
// cuisines, rating, open now, eat in / takeaway / delivery, the contacts it
// shows (call, WhatsApp, email, site, social media), "Send it with a delivery
// man"; then tabs: menu (sections, dishes, prices, sold out), about
// (description, hours, delivery, payments, photos), work (portfolio), reviews.
// When the restaurant confirmed my order ("Served"), a banner asks me to rate
// it (?rate=1 opens it at once).
// API: GET /api/restaurant/restaurants/:id, POST /restaurants/:id/contact,
//      POST /api/reviews/restaurant/deals/visit/:visitId

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, IconButton, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DirectionsRoundedIcon from "@mui/icons-material/DirectionsRounded";
import ContactPhoneRoundedIcon from "@mui/icons-material/ContactPhoneRounded";
import DeliveryDiningRoundedIcon from "@mui/icons-material/DeliveryDiningRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import RestaurantMenuRoundedIcon from "@mui/icons-material/RestaurantMenuRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PlacesMap from "../../../Components/Places/PlacesMap";
import ProfileReviews from "../../../Components/Reviews/ProfileReviews";
import WriteReviewDialog from "../../../Components/Reviews/WriteReviewDialog";
import UserPortfolio from "../../../Components/Profile/Portfolio/UserPortfolio";
import ContactButtons from "../../../Components/Business/ContactButtons";
import HoursList from "../../../Components/Business/HoursList";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import RestaurantLogo from "../Components/RestaurantLogo";
import RatingLine from "../Components/RatingLine";
import ModeChips from "../Components/ModeChips";
import DishCard from "../Components/DishCard";
import SaveRestaurantButton from "../Components/SaveRestaurantButton";
import { COLOR, SOFT, cityName, cuisineLabel, filledSx, hasContact, kindLabel, langOf, money, outlinedSx, paymentLabel } from "../restaurantFormat";
import ShareButton from "../../../Components/Share/ShareButton";

const TABS = ["menu", "about", "work", "reviews"];
const CRITERIA = ["food", "service", "value", "cleanliness"];

function Fact({ icon, label, children }) {
    return (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
            <Box sx={{ color: COLOR, display: "flex", mt: 0.25 }}>{icon}</Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
                <Box sx={{ fontWeight: 700 }}>{children}</Box>
            </Box>
        </Stack>
    );
}

function Menu({ menu = [] }) {
    const { t } = useTranslation();
    const [section, setSection] = useState("all");
    const dishes = menu.reduce((sum, item) => sum + item.dishes.length, 0);
    if (!dishes) return <Alert severity="info">{t("restaurantApp.menu.empty", "The menu is not online yet: contact the restaurant to ask.")}</Alert>;
    const shown = section === "all" ? menu : menu.filter((item) => item.id === section);
    return (
        <Stack spacing={2}>
            <Stack direction="row" sx={{ gap: 1, overflowX: "auto", pb: 0.5, scrollbarWidth: "thin" }}>
                {[{ id: "all", name: t("restaurantApp.menu.all", "All") }, ...menu.filter((item) => item.dishes.length)].map((item) => (
                    <Chip
                        key={item.id}
                        clickable
                        label={item.name}
                        onClick={() => setSection(item.id)}
                        variant={section === item.id ? "filled" : "outlined"}
                        sx={{ flexShrink: 0, fontWeight: 700, ...(section === item.id ? { bgcolor: COLOR, color: "#fff", "&:hover": { bgcolor: "#B91C1C" } } : { bgcolor: "background.paper" }) }}
                    />
                ))}
            </Stack>
            {shown
                .filter((item) => item.dishes.length)
                .map((item) => (
                    <Box key={item.id}>
                        <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>{item.name}</Typography>
                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 1.25 }}>
                            {item.dishes.map((dish) => (
                                <DishCard key={dish.id} dish={dish} />
                            ))}
                        </Box>
                    </Box>
                ))}
        </Stack>
    );
}

export default function RestaurantDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [search, setSearch] = useSearchParams();
    const tab = TABS.includes(search.get("tab")) ? search.get("tab") : "menu";
    const [restaurant, setRestaurant] = useState(null);
    const [error, setError] = useState("");
    const [rating, setRating] = useState(false);
    const [notice, setNotice] = useState("");
    const [reviewsKey, setReviewsKey] = useState(0);

    const load = useCallback(
        () =>
            axiosInstance
                .get(`/restaurant/restaurants/${id}`)
                .then(({ data }) => {
                    setRestaurant(data.restaurant);
                    return data.restaurant;
                })
                .catch((requestError) => setError(requestError.response?.data?.message || t("restaurantApp.details.notFound", "Restaurant not found."))),
        [id, t]
    );

    useEffect(() => {
        let cancelled = false;
        load().then((item) => {
            if (!cancelled && item?.visitToRate && search.get("rate") === "1") setRating(true);
        });
        return () => {
            cancelled = true;
        };
        // Only when the restaurant changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]);

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!restaurant) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress sx={{ color: COLOR }} /></Box>;

    const setTab = (value) => {
        const next = new URLSearchParams(search);
        next.delete("rate");
        if (value === "menu") next.delete("tab");
        else next.set("tab", value);
        setSearch(next, { replace: true });
    };
    const countContact = (channel) => axiosInstance.post(`/restaurant/restaurants/${restaurant.id}/contact`, { channel }).catch(() => {});
    const located = restaurant.lat != null;
    const sendReview = async (body) => {
        await axiosInstance.post(`/reviews/restaurant/deals/visit/${restaurant.visitToRate}`, { ...body, userId: restaurant.ownerId });
        setRating(false);
        setNotice(t("restaurantApp.rate.thanks", "Thank you! Your review helps other clients."));
        setReviewsKey((value) => value + 1);
        await load();
        setTab("reviews");
    };

    return (
        <Box component="main" sx={{ minWidth: 0, bgcolor: "background.default", minHeight: "calc(100vh - 4rem)" }}>
            <Box sx={{ position: "relative", height: { xs: 150, md: 230 }, background: restaurant.cover?.path ? `center / cover no-repeat url(${getImageUrl(restaurant.cover.path)})` : `linear-gradient(135deg, #450A0A, ${COLOR} 60%, #FB923C)` }}>
                <IconButton onClick={() => navigate(-1)} aria-label={t("restaurantApp.actions.back", "Back")} sx={{ position: "absolute", top: 12, insetInlineStart: 12, bgcolor: "rgba(255,255,255,.92)", "&:hover": { bgcolor: "background.paper" } }}>
                    <ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />
                </IconButton>
            </Box>

            <Box sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto", mt: { xs: -6, md: -8 }, position: "relative" }}>
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "20px", boxShadow: "0 12px 30px rgba(15,23,42,.08)" }}>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 2, md: 3 }} sx={{ alignItems: { md: "flex-end" } }}>
                        <RestaurantLogo restaurant={restaurant} size={104} sx={{ mt: { md: -9 }, border: "4px solid var(--ms-FFFFFF)" }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography component="h1" sx={{ fontWeight: 900, fontSize: { xs: "1.6rem", md: "2rem" }, lineHeight: 1.2 }}>{restaurant.name}</Typography>
                            <Typography sx={{ color: COLOR, fontWeight: 700, mt: 0.5 }}>
                                {[kindLabel(t, restaurant.kind), ...(restaurant.cuisines || []).map((item) => cuisineLabel(t, item))].join(" · ")}
                            </Typography>
                            {restaurant.tagline && <Typography sx={{ color: "text.secondary", mt: 0.5 }}>{restaurant.tagline}</Typography>}
                            <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 1, alignItems: "center", flexWrap: "wrap" }}>
                                <RatingLine rating={restaurant.rating} size="medium" />
                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
                                    <PlaceRoundedIcon sx={{ fontSize: 17 }} />
                                    <Typography variant="body2">{[restaurant.address, cityName(restaurant.city, lang)].filter(Boolean).join(", ")}</Typography>
                                </Stack>
                                <OpenNowChip open={restaurant.openNow} />
                            </Stack>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1, flexWrap: "wrap", alignItems: "center" }}>
                                <ModeChips services={restaurant.services} />
                                {restaurant.avgPrice != null && <Chip size="small" label={t("restaurantApp.card.avgPrice", "~{{price}} / person", { price: money(t, restaurant.avgPrice, lang) })} sx={{ fontWeight: 700, bgcolor: "tint.FEF3C7", color: "tintText.92400E" }} />}
                            </Stack>
                        </Box>
                        <Stack spacing={1} sx={{ minWidth: { md: 220 } }}>
                            {restaurant.isOwner ? (
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/restaurants/me")} sx={filledSx}>
                                    {t("restaurantApp.details.edit", "Manage my restaurant")}
                                </Button>
                            ) : (
                                <SaveRestaurantButton restaurantId={restaurant.id} variant="button" />
                            )}
                            <ShareButton type="restaurant" id={restaurant.id} title={restaurant.name} label={restaurant.isOwner ? t("share.myPage", "Share my page") : undefined} color={COLOR} />
                            {located && (
                                <Button variant="outlined" startIcon={<DirectionsRoundedIcon />} component="a" href={`https://www.google.com/maps/dir/?api=1&destination=${restaurant.lat},${restaurant.lng}`} target="_blank" rel="noopener noreferrer" sx={outlinedSx}>
                                    {t("restaurantApp.details.directions", "Directions")}
                                </Button>
                            )}
                        </Stack>
                    </Stack>
                    <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.25, color: COLOR }}>
                            <ContactPhoneRoundedIcon fontSize="small" />
                            <Typography sx={{ fontWeight: 800, color: "text.primary" }}>{t("restaurantApp.details.contact", "Order or ask")}</Typography>
                        </Stack>
                        {hasContact(restaurant.contact) ? (
                            <ContactButtons contact={restaurant.contact} onContact={restaurant.isOwner ? undefined : countContact} />
                        ) : (
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("restaurantApp.details.noContact", "This restaurant does not show its contacts.")}</Typography>
                        )}
                        {!restaurant.isOwner && (
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.5, alignItems: { sm: "center" } }}>
                                <Button size="small" startIcon={<DeliveryDiningRoundedIcon />} onClick={() => navigate(`/delivery-man/request?restaurant=${restaurant.id}`)} sx={{ color: "#DB2777", fontWeight: 700, alignSelf: "flex-start" }}>
                                    {t("restaurantApp.details.courier", "Send it with a delivery man")}
                                </Button>
                                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                    {restaurant.services?.delivery ? t("restaurantApp.details.courierHintDelivery", "Or use a delivery man of the app.") : t("restaurantApp.details.courierHint", "This restaurant does not deliver: a delivery man picks it up for you.")}
                                </Typography>
                            </Stack>
                        )}
                    </Box>
                </Paper>

                {notice && <Alert severity="success" sx={{ mt: 2 }} onClose={() => setNotice("")}>{notice}</Alert>}
                {restaurant.visitToRate && (
                    <Alert
                        severity="warning"
                        icon={<StarRoundedIcon />}
                        sx={{ mt: 2, alignItems: "center" }}
                        action={
                            <Button variant="contained" size="small" onClick={() => setRating(true)} sx={filledSx}>
                                {t("restaurantApp.rate.button", "Rate")}
                            </Button>
                        }
                    >
                        {t("restaurantApp.rate.banner", "{{name}} confirmed your order. How was it?", { name: restaurant.name })}
                    </Alert>
                )}

                <Paper variant="outlined" sx={{ mt: 2, borderRadius: "16px", overflow: "hidden" }}>
                    <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" allowScrollButtonsMobile sx={{ px: 1, "& .Mui-selected": { color: `${COLOR} !important` }, "& .MuiTabs-indicator": { bgcolor: COLOR } }}>
                        <Tab value="menu" label={t("restaurantApp.details.tabs.menu", "Menu ({{count}})", { count: restaurant.dishCount || 0 })} />
                        <Tab value="about" label={t("restaurantApp.details.tabs.about", "About")} />
                        <Tab value="work" label={t("restaurantApp.details.tabs.work", "Photos and news")} />
                        <Tab value="reviews" label={t("restaurantApp.details.tabs.reviews", "Reviews ({{count}})", { count: restaurant.rating?.count || 0 })} />
                    </Tabs>
                </Paper>

                <Box sx={{ mt: 2, mb: 6 }}>
                    {tab === "menu" && <Menu menu={restaurant.menu} />}

                    {tab === "about" && (
                        <Stack spacing={2}>
                            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                                <Typography sx={{ whiteSpace: "pre-line", lineHeight: 1.8, overflowWrap: "anywhere" }} dir="auto">{restaurant.description}</Typography>
                            </Paper>
                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0,1fr))" }, gap: 2 }}>
                                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                                        <ScheduleRoundedIcon sx={{ color: COLOR }} />
                                        <Typography sx={{ fontWeight: 800 }}>{t("business.hours.title", "Opening hours")}</Typography>
                                    </Stack>
                                    <HoursList hours={restaurant.hours} />
                                </Paper>
                                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                                    <Stack spacing={2}>
                                        <Fact icon={<RestaurantMenuRoundedIcon />} label={t("restaurantApp.details.how", "How to eat")}>
                                            <ModeChips services={restaurant.services} />
                                        </Fact>
                                        {restaurant.delivery && (
                                            <Fact icon={<DeliveryDiningRoundedIcon />} label={t("restaurantApp.modes.delivery", "Delivery")}>
                                                <Typography sx={{ fontWeight: 700 }}>
                                                    {[
                                                        restaurant.delivery.fee != null ? (restaurant.delivery.fee ? t("restaurantApp.details.fee", "Fee {{price}}", { price: money(t, restaurant.delivery.fee, lang) }) : t("restaurantApp.details.freeDelivery", "Free delivery")) : "",
                                                        restaurant.delivery.minOrder ? t("restaurantApp.details.minOrder", "Minimum {{price}}", { price: money(t, restaurant.delivery.minOrder, lang) }) : "",
                                                    ]
                                                        .filter(Boolean)
                                                        .join(" · ") || "—"}
                                                </Typography>
                                                {restaurant.delivery.area && <Typography variant="body2" sx={{ color: "text.secondary" }}>{restaurant.delivery.area}</Typography>}
                                            </Fact>
                                        )}
                                        {restaurant.payments?.length > 0 && (
                                            <Fact icon={<PaymentsRoundedIcon />} label={t("restaurantApp.details.payments", "Payment")}>
                                                <Typography sx={{ fontWeight: 700 }}>{restaurant.payments.map((item) => paymentLabel(t, item)).join(", ")}</Typography>
                                            </Fact>
                                        )}
                                    </Stack>
                                </Paper>
                            </Box>
                            {located && (
                                <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                                    <PlacesMap height={280} line={false} places={[{ lat: restaurant.lat, lng: restaurant.lng, city: restaurant.city, address: restaurant.address, color: COLOR, label: restaurant.name, pin: true }]} />
                                </Paper>
                            )}
                            {restaurant.images?.length > 0 && (
                                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.25 }}>
                                    {restaurant.images.map((image) => (
                                        <Box key={image.path} component="a" href={getImageUrl(image.path)} target="_blank" rel="noopener noreferrer">
                                            <Box component="img" src={getImageUrl(image.path)} alt="" loading="lazy" sx={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: "14px", display: "block", bgcolor: SOFT }} />
                                        </Box>
                                    ))}
                                </Box>
                            )}
                        </Stack>
                    )}

                    {tab === "work" && <UserPortfolio api="/restaurant/portfolio" userId={restaurant.ownerId} title={t("restaurantApp.details.tabs.work", "Photos and news")} />}

                    {tab === "reviews" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                            {!restaurant.isOwner && <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>{t("restaurantApp.rate.rule", "Only clients whose order the restaurant confirmed can write a review.")}</Typography>}
                            <ProfileReviews key={reviewsKey} service="restaurant" userId={restaurant.ownerId} name={restaurant.name} readOnly={restaurant.isOwner} />
                        </Paper>
                    )}
                </Box>
            </Box>
            {restaurant.visitToRate && (
                <WriteReviewDialog
                    open={rating}
                    onClose={() => setRating(false)}
                    onSubmit={sendReview}
                    kind="deal"
                    role="provider"
                    criteria={CRITERIA}
                    person={{ firstName: restaurant.name }}
                    subject={{ type: "visit", title: restaurant.name }}
                />
            )}
        </Box>
    );
}
