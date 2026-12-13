// src/Apps/Transporter/Profile/TransporterDetailsPage.jsx
//
// /transporter/:id — a transporter's page: vehicle (photos, capacity, what it
// has), what he moves, where he works, starting price, ratings. Actions: ask
// him (a request sent to him only), call / WhatsApp, save for later; his
// return trips with free space.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import TransporterAvatar from "../Components/TransporterAvatar";
import RatingLine from "../Components/RatingLine";
import ContactButtons from "../Components/ContactButtons";
import ProfileReviews from "../../../Components/Reviews/ProfileReviews";
import UserPortfolio from "../../../Components/Profile/Portfolio/UserPortfolio";
import SaveTransporterButton from "../Components/SaveTransporterButton";
import TransporterTripsSection from "../Trips/TransporterTripsSection";
import { areaLabel, cityName, extraLabel, featureLabel, fullName, kg, langOf, money, serviceLabel, unitLabel, vehicleLabel } from "../transporterFormat";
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

export default function TransporterDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [transporter, setTransporter] = useState(null);
    const [error, setError] = useState("");
    const [photo, setPhoto] = useState(0);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/transporter/transporters/${id}`)
            .then(({ data }) => !cancelled && setTransporter(data.transporter))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("transporterApp.details.notFound", "Transporter not found.")));
        return () => {
            cancelled = true;
        };
    }, [id, t]);

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!transporter) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress /></Box>;

    const images = transporter.images || [];
    const vehicle = transporter.vehicle || {};
    const chip = (label, icon) => <Chip key={label} variant="outlined" icon={icon} label={label} />;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon />} onClick={() => navigate(-1)} sx={{ mb: 1.5 }}>
                {t("transporterApp.actions.back", "Back")}
            </Button>
            <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.6fr) minmax(0,1fr)" }, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                        <Box sx={{ aspectRatio: "16 / 9", bgcolor: "tint.E0F2FE", display: "grid", placeItems: "center" }}>
                            {images.length ? (
                                <Box component="img" src={getImageUrl(images[photo]?.path)} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                                <LocalShippingRoundedIcon sx={{ fontSize: 120, color: "#0891B2" }} />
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
                                        sx={{ width: 84, height: 60, objectFit: "cover", borderRadius: 1.5, cursor: "pointer", outline: index === photo ? "3px solid #0891B2" : "none", flexShrink: 0 }}
                                    />
                                ))}
                            </Stack>
                        )}
                    </Paper>

                    <Section title={t("transporterApp.details.vehicle", "The vehicle")} icon={<LocalShippingRoundedIcon sx={{ color: "#0891B2" }} />}>
                        <Typography sx={{ fontWeight: 800, fontSize: "1.1rem" }}>
                            {vehicleLabel(t, vehicle.type)}
                            {[vehicle.make, vehicle.model].filter(Boolean).length ? ` · ${[vehicle.make, vehicle.model].filter(Boolean).join(" ")}` : ""}
                            {vehicle.year ? ` (${vehicle.year})` : ""}
                        </Typography>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.25 }}>
                            {chip(t("transporterApp.details.capacity", "Carries up to {{value}}", { value: kg(t, vehicle.capacityKg, lang) }), <ScaleRoundedIcon />)}
                            {vehicle.volumeM3 ? chip(`${vehicle.volumeM3} m³`) : null}
                            {(vehicle.features || []).map((value) => chip(featureLabel(t, value)))}
                        </Stack>
                    </Section>

                    <Section title={t("transporterApp.details.services", "What he moves")} icon={<Inventory2OutlinedIcon sx={{ color: "#0891B2" }} />}>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {(transporter.services || []).map((value) => <Chip key={value} color="info" label={serviceLabel(t, value)} />)}
                        </Stack>
                        {(transporter.extras || []).length > 0 && (
                            <>
                                <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>{t("transporterApp.details.extras", "He also does")}</Typography>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                                    {transporter.extras.map((value) =>
                                        chip(value === "helpers" && transporter.helpers ? t("transporterApp.details.helpers", "{{count}} helpers to load", { count: transporter.helpers }) : extraLabel(t, value), value === "helpers" ? <GroupsRoundedIcon /> : undefined)
                                    )}
                                </Stack>
                            </>
                        )}
                    </Section>

                    {transporter.bio && (
                        <Section title={t("transporterApp.details.about", "About")} icon={<LocalShippingRoundedIcon sx={{ color: "#0891B2" }} />}>
                            <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{transporter.bio}</Typography>
                        </Section>
                    )}

                    <TransporterTripsSection transporterId={transporter.id} isOwner={transporter.isOwner} />
                    <UserPortfolio api="/transporter/portfolio" userId={transporter.userId} title={t("transporterApp.details.portfolio", "Portfolio")} />
                    <Section title={t("transporterApp.details.reviews", "Ratings of clients")} icon={<StarRoundedIcon sx={{ color: "#F59E0B" }} />}>
                        <ProfileReviews service="transporter" userId={transporter.userId} name={fullName(transporter)} readOnly={transporter.isOwner} />
                    </Section>
                </Stack>

                <Stack spacing={2.5} sx={{ minWidth: 0, position: { md: "sticky" }, top: { md: 88 } }}>
                    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                            <TransporterAvatar person={transporter} size={60} online={transporter.available} />
                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2, overflowWrap: "anywhere" }}>{fullName(transporter)}</Typography>
                                {transporter.companyName && <Typography variant="body2" sx={{ color: "text.secondary" }}>{[transporter.firstName, transporter.lastName].filter(Boolean).join(" ")}</Typography>}
                                <RatingLine rating={transporter.rating} rides={transporter.completedJobs} />
                            </Box>
                        </Stack>
                        {transporter.available && <Chip size="small" sx={{ mt: 1.5, bgcolor: "tint.DCFCE7", color: "tintText.166534", fontWeight: 700 }} label={t("transporterApp.availableNow", "Available now")} />}
                        <Stack spacing={0.75} sx={{ mt: 1.5 }}>
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color: "text.secondary" }}>
                                <PlaceOutlinedIcon sx={{ fontSize: 18 }} />
                                <Typography variant="body2">{cityName(transporter.baseCity, lang)} · {areaLabel(t, transporter.serviceArea)}</Typography>
                            </Stack>
                            {transporter.serviceArea !== "city" && (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {transporter.intercityCities?.length
                                        ? t("transporterApp.details.goesTo", "Goes to: {{cities}}", { cities: transporter.intercityCities.map((city) => cityName(city, lang)).join(", ") })
                                        : t("transporterApp.details.anyCity", "Goes to any city")}
                                </Typography>
                            )}
                            {transporter.price?.from > 0 && (
                                <Typography sx={{ fontWeight: 800, color: "tintText.0E7490", mt: 0.5 }}>
                                    {t("transporterApp.card.from", "From {{price}}", { price: money(t, transporter.price.from, lang) })} {unitLabel(t, transporter.price.unit)}
                                </Typography>
                            )}
                        </Stack>
                        <Stack spacing={1.25} sx={{ mt: 2 }}>
                            {transporter.isOwner ? (
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/transporter/publish")}>
                                    {t("transporterApp.details.edit", "Edit my profile")}
                                </Button>
                            ) : (
                                <>
                                    <Button variant="contained" size="large" startIcon={<PostAddRoundedIcon />} onClick={() => navigate(`/transporter/request?transporter=${transporter.id}`)}>
                                        {t("transporterApp.details.ask", "Ask this transporter")}
                                    </Button>
                                    <ContactButtons contact={transporter.contact} fullWidth />
                                    <SaveTransporterButton transporterId={transporter.id} variant="button" />
                                </>
                            )}
                            <ShareButton type="transporter" id={transporter.id} title={transporter.companyName || [transporter.firstName, transporter.lastName].filter(Boolean).join(" ")} label={transporter.isOwner ? t("share.myPage", "Share my page") : undefined} fullWidth />
                        </Stack>
                        {!transporter.isOwner && (
                            <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
                                {t("transporterApp.details.askHint", "Your request goes to him only; he answers with his price. Or post it to every transporter of your city.")}
                            </Typography>
                        )}
                    </Paper>
                </Stack>
            </Box>
        </Box>
    );
}
