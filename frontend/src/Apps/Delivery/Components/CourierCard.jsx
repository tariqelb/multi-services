// src/Apps/Delivery/Components/CourierCard.jsx
// One delivery man in the list: photo, available now / working hours,
// rating, city, what he delivers, max kg, prices. Click: his page.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import { DeliveryRiderSvgIcon } from "../../../Components/ui/icons/DeliveryRiderIcon";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";

import getImageUrl from "../../../utils/getImageUrl";
import { cityName, fullName, hoursText, kg, langOf, priceText, serviceLabel, vehicleLabel } from "../courierFormat";
import CourierAvatar from "./CourierAvatar";
import RatingLine from "./RatingLine";
import SaveCourierButton from "./SaveCourierButton";

export default function CourierCard({ courier, onClick, onSavedChange, footer = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const photo = courier.images?.[0]?.path ? getImageUrl(courier.images[0].path) : "";
    const services = courier.services || [];

    return (
        <Card variant="outlined" sx={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", borderRadius: "16px", transition: "box-shadow .15s, transform .15s", "&:hover": { boxShadow: "0 10px 24px rgba(15,23,42,.10)", transform: "translateY(-2px)" } }}>
            <CardActionArea onClick={onClick} sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start" }}>
                <Box sx={{ position: "relative", aspectRatio: "16 / 9", bgcolor: "tint.FCE7F3", display: "grid", placeItems: "center", overflow: "hidden" }}>
                    {photo ? <Box component="img" src={photo} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <DeliveryRiderSvgIcon sx={{ fontSize: 76, color: "#DB2777" }} />}
                    {courier.available && (
                        <Chip size="small" label={t("deliveryApp.availableNow", "Available now")} sx={{ position: "absolute", top: 10, insetInlineStart: 10, fontWeight: 700, bgcolor: "tint.DCFCE7", color: "tintText.166534" }} />
                    )}
                    <Chip
                        size="small"
                        label={vehicleLabel(t, courier.vehicle?.type)}
                        sx={{ position: "absolute", bottom: 10, insetInlineStart: 10, fontWeight: 800, bgcolor: "rgba(15,23,42,.82)", color: "#fff" }}
                    />
                </Box>
                <Stack spacing={1} sx={{ p: 1.75, flex: 1, width: "100%" }}>
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                        <CourierAvatar person={courier} size={44} online={courier.available} />
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(courier)}</Typography>
                            <RatingLine rating={courier.rating} rides={courier.completedJobs} />
                        </Box>
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary", minWidth: 0 }}>
                        <PlaceOutlinedIcon sx={{ fontSize: 17 }} />
                        <Typography variant="body2" noWrap>
                            {[cityName(courier.baseCity, lang), ...(courier.neighbourhoods || []).slice(0, 2)].join(" · ")}
                            {(courier.neighbourhoods || []).length > 2 ? ` +${courier.neighbourhoods.length - 2}` : ""}
                        </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: courier.worksNow ? "tintText.166534" : "text.secondary", minWidth: 0 }}>
                        <ScheduleRoundedIcon sx={{ fontSize: 17 }} />
                        <Typography variant="body2" noWrap>{hoursText(t, courier)}</Typography>
                    </Stack>
                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                        {services.slice(0, 3).map((value) => serviceLabel(t, value)).join(" · ")}
                        {services.length > 3 ? ` +${services.length - 3}` : ""}
                    </Typography>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: "auto", alignItems: "center" }}>
                        <Chip size="small" variant="outlined" icon={<ScaleRoundedIcon />} label={kg(t, courier.vehicle?.capacityKg, lang)} />
                        {courier.approxDistanceKm != null && <Chip size="small" color="secondary" variant="outlined" icon={<NearMeRoundedIcon />} label={t("deliveryApp.map.distance", "≈ {{km}} km", { km: courier.approxDistanceKm })} />}
                        {courier.price?.from != null && (
                            <Typography variant="body2" sx={{ marginInlineStart: "auto", fontWeight: 800, color: "tintText.BE185D" }}>
                                {priceText(t, courier, lang)}
                            </Typography>
                        )}
                    </Stack>
                </Stack>
            </CardActionArea>
            <SaveCourierButton courierId={courier.id} onChange={onSavedChange} sx={{ position: "absolute", top: 10, insetInlineEnd: 10 }} />
            {footer}
        </Card>
    );
}
