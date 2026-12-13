// src/Apps/Transporter/Components/TransporterCard.jsx
// One transporter in the list: vehicle photo, available now, rating, city,
// where he works, vehicle and capacity, what he moves. Click: his page.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";

import getImageUrl from "../../../utils/getImageUrl";
import { areaLabel, cityName, fullName, kg, langOf, money, serviceLabel, unitLabel, vehicleLabel } from "../transporterFormat";
import TransporterAvatar from "./TransporterAvatar";
import RatingLine from "./RatingLine";
import SaveTransporterButton from "./SaveTransporterButton";

export default function TransporterCard({ transporter, onClick, onSavedChange, footer = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const photo = transporter.images?.[0]?.path ? getImageUrl(transporter.images[0].path) : "";
    const services = transporter.services || [];

    return (
        <Card variant="outlined" sx={{ position: "relative", height: "100%", display: "flex", flexDirection: "column", borderRadius: "16px", transition: "box-shadow .15s, transform .15s", "&:hover": { boxShadow: "0 10px 24px rgba(15,23,42,.10)", transform: "translateY(-2px)" } }}>
            <CardActionArea onClick={onClick} sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start" }}>
                <Box sx={{ position: "relative", aspectRatio: "16 / 9", bgcolor: "tint.E0F2FE", display: "grid", placeItems: "center", overflow: "hidden" }}>
                    {photo ? <Box component="img" src={photo} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <LocalShippingRoundedIcon sx={{ fontSize: 76, color: "#0891B2" }} />}
                    {transporter.available && (
                        <Chip size="small" label={t("transporterApp.availableNow", "Available now")} sx={{ position: "absolute", top: 10, insetInlineStart: 10, fontWeight: 700, bgcolor: "tint.DCFCE7", color: "tintText.166534" }} />
                    )}
                    <Chip
                        size="small"
                        label={vehicleLabel(t, transporter.vehicle?.type)}
                        sx={{ position: "absolute", bottom: 10, insetInlineStart: 10, fontWeight: 800, bgcolor: "rgba(15,23,42,.82)", color: "#fff" }}
                    />
                </Box>
                <Stack spacing={1} sx={{ p: 1.75, flex: 1, width: "100%" }}>
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                        <TransporterAvatar person={transporter} size={44} online={transporter.available} />
                        <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(transporter)}</Typography>
                            <RatingLine rating={transporter.rating} rides={transporter.completedJobs} />
                        </Box>
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary", minWidth: 0 }}>
                        <PlaceOutlinedIcon sx={{ fontSize: 17 }} />
                        <Typography variant="body2" noWrap>
                            {cityName(transporter.baseCity, lang)} · {areaLabel(t, transporter.serviceArea)}
                        </Typography>
                    </Stack>
                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                        {services.slice(0, 3).map((value) => serviceLabel(t, value)).join(" · ")}
                        {services.length > 3 ? ` +${services.length - 3}` : ""}
                    </Typography>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: "auto", alignItems: "center" }}>
                        <Chip size="small" variant="outlined" icon={<ScaleRoundedIcon />} label={kg(t, transporter.vehicle?.capacityKg, lang)} />
                        {transporter.helpers > 0 && <Chip size="small" variant="outlined" icon={<GroupsRoundedIcon />} label={t("transporterApp.card.helpers", "{{count}} helpers", { count: transporter.helpers })} />}
                        {transporter.price?.from > 0 && (
                            <Typography variant="body2" sx={{ marginInlineStart: "auto", fontWeight: 800, color: "tintText.0E7490" }}>
                                {t("transporterApp.card.from", "From {{price}}", { price: money(t, transporter.price.from, lang) })} <Box component="span" sx={{ fontWeight: 500, color: "text.secondary" }}>{unitLabel(t, transporter.price.unit)}</Box>
                            </Typography>
                        )}
                    </Stack>
                </Stack>
            </CardActionArea>
            <SaveTransporterButton transporterId={transporter.id} onChange={onSavedChange} sx={{ position: "absolute", top: 10, insetInlineEnd: 10 }} />
            {footer}
        </Card>
    );
}
