// src/Apps/Driver/Profile/DriverDetailsPage.jsx
//
// /driver/:id — a taxi driver's public page: picture, rating, where he
// drives, his taxi, call / WhatsApp, "Ask this driver", his shared trips and
// the ratings of his clients.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import ForkRightRoundedIcon from "@mui/icons-material/ForkRightRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { MediaGallery } from "../../../Components/ui/DetailsKit";
import getImageUrl from "../../../utils/getImageUrl";
import ContactButtons from "../Components/ContactButtons";
import DriverAvatar from "../Components/DriverAvatar";
import RatingLine from "../Components/RatingLine";
import ProfileReviews from "../../../Components/Reviews/ProfileReviews";
import UserPortfolio from "../../../Components/Profile/Portfolio/UserPortfolio";
import FavoriteButton from "../Components/FavoriteButton";
import ReportButton from "../Components/ReportButton";
import { areaLabel, carText, cityName, formatDateTime, fullName, languageLabel, langOf, money } from "../driverFormat";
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

export default function DriverDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [driver, setDriver] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/driver/drivers/${id}`)
            .then(({ data }) => !cancelled && setDriver(data.driver))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("driverApp.details.notFound", "Driver not found.")));
        return () => {
            cancelled = true;
        };
    }, [id, t]);

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!driver) return <Box sx={{ ...pagePaddingSx, display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box>;

    const images = (driver.carImages || []).map((image) => getImageUrl(image.path));

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1080, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />} onClick={() => navigate("/driver")} sx={{ mb: 1.5 }}>
                {t("driverApp.nav.drivers", "Taxi drivers")}
            </Button>

            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "18px", mb: 2.5, background: "linear-gradient(135deg, var(--ms-FFFBEB) 0%, var(--ms-FFFFFF) 60%)" }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} sx={{ alignItems: { sm: "center" } }}>
                    <DriverAvatar person={driver} size={88} online={driver.online} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                            <Typography variant="h5" sx={{ fontWeight: 900 }}>{fullName(driver)}</Typography>
                            <Chip size="small" label={driver.online ? t("driverApp.online", "Online") : t("driverApp.offline", "Offline")} color={driver.online ? "success" : "default"} />
                            {driver.taxiNumber && <Chip size="small" label={`N° ${driver.taxiNumber}`} sx={{ bgcolor: "#FACC15", fontWeight: 800 }} />}
                            {!driver.isOwner && <FavoriteButton driverId={driver.id} isFavorite={driver.isFavorite} size="small" sx={{ border: "1px solid", borderColor: "divider" }} />}
                        </Stack>
                        <RatingLine rating={driver.rating} rides={driver.completedRides} />
                        <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
                            {cityName(driver.baseCity, lang)} · {areaLabel(t, driver.serviceArea)}
                        </Typography>
                    </Box>
                    <Stack spacing={1} sx={{ minWidth: { sm: 230 } }}>
                        {driver.isOwner ? (
                            <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/driver/publish")}>{t("driverApp.details.edit", "Edit my profile")}</Button>
                        ) : (
                            <>
                                <Button
                                    variant="contained"
                                    size="large"
                                    startIcon={<NearMeRoundedIcon />}
                                    onClick={() => navigate(`/driver/request?driver=${driver.id}`)}
                                    sx={{ bgcolor: "#FACC15", color: "#111827", fontWeight: 800, "&:hover": { bgcolor: "#EAB308" } }}
                                >
                                    {t("driverApp.details.ask", "Ask this driver")}
                                </Button>
                                <ContactButtons contact={driver.contact} size="small" />
                                <ReportButton role="driver" userId={driver.userId} name={[driver.firstName, driver.lastName].filter(Boolean).join(" ")} size="small" />
                            </>
                        )}
                        <ShareButton type="driver" id={driver.id} title={[driver.firstName, driver.lastName].filter(Boolean).join(" ")} label={driver.isOwner ? t("share.myPage", "Share my page") : undefined} fullWidth />
                    </Stack>
                </Stack>
            </Paper>

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.4fr) minmax(0,1fr)" }, gap: 2.5, alignItems: "start" }}>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    {images.length > 0 && <MediaGallery images={images} alt={carText(t, driver.car)} />}
                    <Section title={t("driverApp.details.taxi", "The taxi")} icon={<LocalTaxiRoundedIcon sx={{ color: "#CA8A04" }} />}>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {carText(t, driver.car) && <Chip label={carText(t, driver.car)} />}
                            <Chip label={t("driverApp.card.seats", "{{count}} places", { count: driver.car.seats })} />
                            {driver.car.airConditioning && <Chip label={t("driverApp.card.ac", "A/C")} />}
                            {driver.languages.map((value) => <Chip key={value} variant="outlined" label={languageLabel(t, value)} />)}
                        </Stack>
                        {driver.bio && <Typography sx={{ mt: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{driver.bio}</Typography>}
                        {driver.serviceArea !== "city" && (
                            <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
                                {driver.intercityCities.length
                                    ? t("driverApp.card.goesTo", "Goes to: {{cities}}", { cities: driver.intercityCities.map((city) => cityName(city, lang)).join(", ") })
                                    : t("driverApp.details.anyCity", "Drives to any city.")}
                            </Typography>
                        )}
                    </Section>
                    <UserPortfolio api="/driver/portfolio" userId={driver.userId} title={t("driverApp.details.portfolio", "Portfolio")} />
                    <Section title={t("driverApp.details.reviews", "Ratings of clients")} icon={<StarRoundedIcon sx={{ color: "#F59E0B" }} />}>
                        <ProfileReviews service="driver" userId={driver.userId} name={fullName(driver)} readOnly={driver.isOwner} />
                    </Section>
                </Stack>
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                    <Section title={t("driverApp.details.trips", "Shared trips")} icon={<ForkRightRoundedIcon color="primary" />}>
                        {driver.trips.length ? (
                            <Stack spacing={1}>
                                {driver.trips.map((trip) => (
                                    <Paper key={trip.id} variant="outlined" onClick={() => navigate(`/driver/trips/${trip.id}`)} sx={{ p: 1.5, borderRadius: 2, cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}>
                                        <Typography sx={{ fontWeight: 800 }}>{cityName(trip.fromCity, lang)} → {cityName(trip.toCity, lang)}</Typography>
                                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                            {formatDateTime(trip.departureAt, lang)} · {money(t, trip.pricePerPerson, lang)} · {t("driverApp.trips.placesLeft", "{{count}} place(s) left", { count: trip.placesLeft })}
                                        </Typography>
                                    </Paper>
                                ))}
                            </Stack>
                        ) : (
                            <Typography sx={{ color: "text.secondary" }}>{t("driverApp.details.noTrips", "No shared trip planned.")}</Typography>
                        )}
                    </Section>
                </Stack>
            </Box>
        </Box>
    );
}
