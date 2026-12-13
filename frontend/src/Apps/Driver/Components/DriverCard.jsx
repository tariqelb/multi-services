// src/Apps/Driver/Components/DriverCard.jsx
// One taxi driver in the list: picture, online, rating, city, where he
// drives, taxi. Click: his profile.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import AcUnitRoundedIcon from "@mui/icons-material/AcUnitRounded";
import EventSeatRoundedIcon from "@mui/icons-material/EventSeatRounded";

import getImageUrl from "../../../utils/getImageUrl";
import { areaLabel, carText, cityName, COLOR_SWATCH, fullName, langOf } from "../driverFormat";
import DriverAvatar from "./DriverAvatar";
import RatingLine from "./RatingLine";
import FavoriteButton from "./FavoriteButton";

export default function DriverCard({ driver, onClick, onFavoriteChange, footer = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const photo = driver.carImages?.[0]?.path ? getImageUrl(driver.carImages[0].path) : "";

    return (
        <Card variant="outlined" sx={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", borderRadius: "16px", transition: "box-shadow .15s, transform .15s", "&:hover": { boxShadow: "0 10px 24px rgba(15,23,42,.10)", transform: "translateY(-2px)" } }}>
            <CardActionArea onClick={onClick} sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start" }}>
                <Box sx={{ position: "relative", aspectRatio: "16 / 9", bgcolor: "tint.FEF9C3", display: "grid", placeItems: "center", overflow: "hidden" }}>
                    {photo ? (
                        <Box component="img" src={photo} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                        <LocalTaxiRoundedIcon sx={{ fontSize: 72, color: COLOR_SWATCH[driver.car?.color] && driver.car.color !== "white" ? COLOR_SWATCH[driver.car.color] : "#CA8A04" }} />
                    )}
                    <Chip
                        size="small"
                        label={driver.online ? t("driverApp.online", "Online") : t("driverApp.offline", "Offline")}
                        sx={{
                            position: "absolute",
                            top: 10,
                            insetInlineStart: 10,
                            fontWeight: 700,
                            bgcolor: driver.online ? "tint.DCFCE7" : "rgba(255,255,255,.92)",
                            color: driver.online ? "tintText.166534" : "neutral.500",
                        }}
                    />
                    {driver.taxiNumber && (
                        <Chip size="small" label={`N° ${driver.taxiNumber}`} sx={{ position: "absolute", top: 10, insetInlineEnd: 10, bgcolor: "#FACC15", color: "#111827", fontWeight: 800 }} />
                    )}
                </Box>
                <Stack spacing={1} sx={{ p: 1.75, flex: 1 }}>
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                        <DriverAvatar person={driver} size={44} online={driver.online} />
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(driver)}</Typography>
                            <RatingLine rating={driver.rating} rides={driver.completedRides} />
                        </Box>
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
                        <PlaceOutlinedIcon sx={{ fontSize: 17 }} />
                        <Typography variant="body2" noWrap>
                            {cityName(driver.baseCity, lang)} · {areaLabel(t, driver.serviceArea)}
                        </Typography>
                    </Stack>
                    {driver.serviceArea !== "city" && driver.intercityCities?.length > 0 && (
                        <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                            {t("driverApp.card.goesTo", "Goes to: {{cities}}", { cities: driver.intercityCities.map((city) => cityName(city, lang)).join(", ") })}
                        </Typography>
                    )}
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: "auto" }}>
                        {carText(t, driver.car) && <Chip size="small" variant="outlined" icon={<LocalTaxiRoundedIcon />} label={carText(t, driver.car)} />}
                        <Chip size="small" variant="outlined" icon={<EventSeatRoundedIcon />} label={t("driverApp.card.seats", "{{count}} places", { count: driver.car?.seats || 4 })} />
                        {driver.car?.airConditioning && <Chip size="small" variant="outlined" icon={<AcUnitRoundedIcon />} label={t("driverApp.card.ac", "A/C")} />}
                    </Stack>
                </Stack>
            </CardActionArea>
            {/* Outside the card's button (a button cannot hold another one) */}
            <FavoriteButton driverId={driver.id} isFavorite={driver.isFavorite} onChange={onFavoriteChange} size="small" sx={{ position: "absolute", top: 44, insetInlineEnd: 10 }} />
            {/* Optional actions under the card (e.g. "Ask this driver" in My favourites). */}
            {footer}
        </Card>
    );
}
