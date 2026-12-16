// src/Apps/Delivery/Profile/CourierDetailsPage.jsx
//
// /delivery-man/:id — a delivery man's page: photos, how he delivers (vehicle,
// max kg, box, what he has), what he delivers and does (cash on delivery, buy
// for you), where and when he works, his prices, ratings and portfolio.
// Actions: ask him (a delivery for him only), call / WhatsApp, save him in
// "My delivery men".

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import TwoWheelerRoundedIcon from "@mui/icons-material/TwoWheelerRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";
import { DeliveryRiderSvgIcon } from "../../../Components/ui/icons/DeliveryRiderIcon";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import CourierAvatar from "../Components/CourierAvatar";
import RatingLine from "../Components/RatingLine";
import ContactButtons from "../Components/ContactButtons";
import ProfileReviews from "../../../Components/Reviews/ProfileReviews";
import UserPortfolio from "../../../Components/Profile/Portfolio/UserPortfolio";
import SaveCourierButton from "../Components/SaveCourierButton";
import { areaLabel, cityName, extraLabel, featureLabel, fullName, hoursText, kg, langOf, money, PRICE_EXTRAS, priceText, serviceLabel, vehicleLabel } from "../courierFormat";
import ShareButton from "../../../Components/Share/ShareButton";

function Section({ title, icon, children }) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                {icon}
                <Typography sx={{ fontWeight: 800 }}>{title}</Typography>
            </Stack>
            {children}
        </Paper>
    );
}

export default function CourierDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [courier, setCourier] = useState(null);
    const [error, setError] = useState("");
    const [photo, setPhoto] = useState(0);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/courier/couriers/${id}`)
            .then(({ data }) => !cancelled && setCourier(data.courier))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("deliveryApp.details.notFound", "Delivery man not found.")));
        return () => {
            cancelled = true;
        };
    }, [id, t]);

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!courier) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress /></Box>;

    const images = courier.images || [];
    const vehicle = courier.vehicle || {};
    const chip = (label, icon) => <Chip key={label} variant="outlined" icon={icon} label={label} />;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(-1)} sx={{ mb: 1.5 }}>
                {t("deliveryApp.actions.back", "Back")}
            </Button>
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.6fr) minmax(0,1fr)" }, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                        <Box sx={{ aspectRatio: "16 / 9", bgcolor: "tint.FCE7F3", display: "grid", placeItems: "center" }}>
                            {images.length ? (
                                <Box component="img" src={getImageUrl(images[photo]?.path)} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                                <DeliveryRiderSvgIcon sx={{ fontSize: 120, color: "#DB2777" }} />
                            )}
                        </Box>
                        {images.length > 1 && (
                            <Stack direction="row" spacing={1} sx={{ p: 1, overflowX: "auto" }}>
                                {images.map((image, index) => (
                                    <Box
                                        key={image.path}
                                        component="img"
                                        src={getImageUrl(image.path)}
                                        alt=""
                                        onClick={() => setPhoto(index)}
                                        sx={{ width: 84, height: 60, objectFit: "cover", borderRadius: 1.5, cursor: "pointer", outline: index === photo ? "3px solid #DB2777" : "none", flexShrink: 0 }}
                                    />
                                ))}
                            </Stack>
                        )}
                    </Paper>

                    <Section title={t("deliveryApp.details.vehicle", "How he delivers")} icon={<TwoWheelerRoundedIcon sx={{ color: "#DB2777" }} />}>
                        <Typography sx={{ fontWeight: 800, fontSize: "1.1rem" }}>
                            {vehicleLabel(t, vehicle.type)}
                            {[vehicle.make, vehicle.model].filter(Boolean).length ? ` · ${[vehicle.make, vehicle.model].filter(Boolean).join(" ")}` : ""}
                        </Typography>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.25 }}>
                            {chip(t("deliveryApp.details.capacity", "Carries up to {{value}}", { value: kg(t, vehicle.capacityKg, lang) }), <ScaleRoundedIcon />)}
                            {vehicle.volumeL ? chip(t("deliveryApp.details.box", "Box of {{value}} L", { value: vehicle.volumeL })) : null}
                            {(vehicle.features || []).map((value) => chip(featureLabel(t, value)))}
                        </Stack>
                    </Section>

                    <Section title={t("deliveryApp.details.services", "What he delivers")} icon={<Inventory2OutlinedIcon sx={{ color: "#DB2777" }} />}>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {(courier.services || []).map((value) => <Chip key={value} color="info" label={serviceLabel(t, value)} />)}
                        </Stack>
                        {(courier.extras || []).length > 0 && (
                            <>
                                <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>{t("deliveryApp.details.extras", "He also does")}</Typography>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                                    {courier.extras.map((value) =>
                                        chip(value === "buyForMe" && courier.maxAdvance ? t("deliveryApp.details.buyForMe", "Buys for you (advances up to {{price}})", { price: money(t, courier.maxAdvance, lang) }) : extraLabel(t, value))
                                    )}
                                </Stack>
                            </>
                        )}
                    </Section>

                    <Section title={t("deliveryApp.details.whenWhere", "Where and when")} icon={<ScheduleRoundedIcon sx={{ color: "#DB2777" }} />}>
                        <Typography sx={{ fontWeight: 700 }}>{hoursText(t, courier)}</Typography>
                        <Chip size="small" sx={{ mt: 1, fontWeight: 700, ...(courier.worksNow ? { bgcolor: "tint.DCFCE7", color: "tintText.166534" } : {}) }} label={courier.worksNow ? t("deliveryApp.details.workingNow", "Working hours now") : t("deliveryApp.details.notNow", "Outside his working hours")} />
                        {(courier.neighbourhoods || []).length > 0 && (
                            <>
                                <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>{t("deliveryApp.details.neighbourhoods", "Neighbourhoods")}</Typography>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                                    {courier.neighbourhoods.map((value) => chip(value))}
                                </Stack>
                            </>
                        )}
                    </Section>

                    <Section title={t("deliveryApp.details.prices", "Prices")} icon={<PaidOutlinedIcon sx={{ color: "#DB2777" }} />}>
                        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 1 }}>
                            {[
                                ["from", t("deliveryApp.form.priceFrom", "Starting price")],
                                ["perKm", t("deliveryApp.form.perKm", "Per km")],
                                ["urgent", t("deliveryApp.form.urgent", "Extra when urgent")],
                                ["night", t("deliveryApp.form.night", "Extra at night")],
                            ]
                                .filter(([key]) => courier.price?.[key] != null)
                                .map(([key, label]) => (
                                    <Box key={key} sx={{ p: 1.25, borderRadius: 2, bgcolor: "tint.FDF2F8" }}>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
                                        <Typography sx={{ fontWeight: 800 }}>{money(t, courier.price[key], lang)}</Typography>
                                    </Box>
                                ))}
                        </Box>
                        <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>{t("deliveryApp.details.pricesHint", "Ask him: your request shows the estimated price with the distance.")}</Typography>
                    </Section>

                    {courier.bio && (
                        <Section title={t("deliveryApp.details.about", "About")} icon={<DeliveryRiderSvgIcon sx={{ color: "#DB2777" }} />}>
                            <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{courier.bio}</Typography>
                        </Section>
                    )}

                    <UserPortfolio api="/courier/portfolio" userId={courier.userId} title={t("deliveryApp.details.portfolio", "Portfolio")} />
                    <Section title={t("deliveryApp.details.reviews", "Ratings of clients")} icon={<StarRoundedIcon sx={{ color: "#F59E0B" }} />}>
                        <ProfileReviews service="courier" userId={courier.userId} name={fullName(courier)} readOnly={courier.isOwner} />
                    </Section>
                </Stack>

                <Stack spacing={2.5} sx={{ minWidth: 0, position: { md: "sticky" }, top: { md: 88 } }}>
                    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                            <CourierAvatar person={courier} size={60} online={courier.available} />
                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2, overflowWrap: "anywhere" }}>{fullName(courier)}</Typography>
                                {courier.companyName && <Typography variant="body2" sx={{ color: "text.secondary" }}>{[courier.firstName, courier.lastName].filter(Boolean).join(" ")}</Typography>}
                                <RatingLine rating={courier.rating} rides={courier.completedJobs} />
                            </Box>
                        </Stack>
                        {courier.available && <Chip size="small" sx={{ mt: 1.5, bgcolor: "tint.DCFCE7", color: "tintText.166534", fontWeight: 700 }} label={t("deliveryApp.availableNow", "Available now")} />}
                        <Stack spacing={0.75} sx={{ mt: 1.5 }}>
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color: "text.secondary" }}>
                                <PlaceOutlinedIcon sx={{ fontSize: 18 }} />
                                <Typography variant="body2">{cityName(courier.baseCity, lang)} · {areaLabel(t, courier.serviceArea)}</Typography>
                            </Stack>
                            {courier.serviceArea !== "city" && (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {courier.intercityCities?.length
                                        ? t("deliveryApp.details.goesTo", "Also goes to: {{cities}}", { cities: courier.intercityCities.map((city) => cityName(city, lang)).join(", ") })
                                        : t("deliveryApp.details.anyCity", "Goes to any nearby town")}
                                </Typography>
                            )}
                            {courier.price?.from != null && (
                                <Typography sx={{ fontWeight: 800, color: "tintText.BE185D", mt: 0.5 }}>
                                    {priceText(t, courier, lang)}
                                </Typography>
                            )}
                            {courier.price?.from != null && PRICE_EXTRAS.some((key) => Number(courier.price?.[key]) > 0) && (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {PRICE_EXTRAS.filter((key) => Number(courier.price?.[key]) > 0)
                                        .map((key) => `${t(`deliveryApp.suggest.${key}`, key)} +${money(t, courier.price[key], lang)}`)
                                        .join(" · ")}
                                </Typography>
                            )}
                        </Stack>
                        <Stack spacing={1.25} sx={{ mt: 2 }}>
                            {courier.isOwner ? (
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/delivery-man/publish")}>
                                    {t("deliveryApp.details.edit", "Edit my profile")}
                                </Button>
                            ) : (
                                <>
                                    <Button variant="contained" size="large" startIcon={<PostAddRoundedIcon />} onClick={() => navigate(`/delivery-man/request?courier=${courier.id}`)}>
                                        {t("deliveryApp.details.ask", "Ask this delivery man")}
                                    </Button>
                                    <ContactButtons contact={courier.contact} fullWidth />
                                    <SaveCourierButton courierId={courier.id} variant="button" />
                                </>
                            )}
                            <ShareButton type="courier" id={courier.id} title={courier.companyName || [courier.firstName, courier.lastName].filter(Boolean).join(" ")} label={courier.isOwner ? t("share.myPage", "Share my page") : undefined} fullWidth />
                        </Stack>
                        {!courier.isOwner && (
                            <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
                                {t("deliveryApp.details.askHint", "Your request goes to him only; he answers with his price. Or post it to every delivery man of your city.")}
                            </Typography>
                        )}
                    </Paper>
                </Stack>
            </Box>
        </Box>
    );
}
