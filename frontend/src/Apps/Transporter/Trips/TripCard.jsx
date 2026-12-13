// src/Apps/Transporter/Trips/TripCard.jsx
// One return trip in a list: route (with the cities on the way), date, free
// space, price, vehicle, the transporter. Click: the trip page.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import EventRoundedIcon from "@mui/icons-material/EventRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import RepeatRoundedIcon from "@mui/icons-material/RepeatRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";

import TransporterAvatar from "../Components/TransporterAvatar";
import RatingLine from "../Components/RatingLine";
import { TRIP_STATUS_COLORS, fullName, langOf, tripDateText, tripPriceText, tripStatusLabel, vehicleLabel } from "../transporterFormat";
import TripRoute from "./TripRoute";
import SpaceBar from "./SpaceBar";

export default function TripCard({ trip, onClick, footer = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const color = TRIP_STATUS_COLORS[trip.status] || "#64748B";
    return (
        <Card variant="outlined" sx={{ borderRadius: "16px", height: "100%", display: "flex", flexDirection: "column", transition: "box-shadow .15s, transform .15s", "&:hover": { boxShadow: "0 10px 24px rgba(15,23,42,.10)", transform: "translateY(-2px)" } }}>
            <CardActionArea onClick={onClick} sx={{ p: 2, flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch", justifyContent: "flex-start", gap: 1.25 }}>
                <TripRoute trip={trip} />
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", color: "text.secondary", alignItems: "center" }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <EventRoundedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary" }}>{tripDateText(t, trip, lang)}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <LocalShippingRoundedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2">{vehicleLabel(t, trip.vehicleType)}</Typography>
                    </Stack>
                    {trip.repeatWeekly && <Chip size="small" variant="outlined" icon={<RepeatRoundedIcon />} label={t("transporterApp.trips.weekly", "Every week")} sx={{ height: 22 }} />}
                    {trip.status !== "open" && <Chip size="small" label={tripStatusLabel(t, trip.status)} sx={{ height: 22, fontWeight: 800, bgcolor: `${color}1A`, color }} />}
                </Stack>
                <SpaceBar trip={trip} />
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 900, fontSize: "1.05rem", lineHeight: 1.2 }}>{tripPriceText(t, trip.price, lang)}</Typography>
                    {trip.price?.lastCallOn && <Chip size="small" icon={<BoltRoundedIcon />} label={t("transporterApp.trips.lastCall", "Last call")} sx={{ height: 22, bgcolor: "tint.FEF3C7", color: "tintText.92400E", fontWeight: 800, "& .MuiChip-icon": { color: "#D97706", fontSize: 16 } }} />}
                </Stack>
                {(trip.transporter || (trip.isOwner && trip.stats)) && (
                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mt: "auto", pt: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                        {trip.transporter && <TransporterAvatar person={trip.transporter} size={34} />}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            {trip.transporter && <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{fullName(trip.transporter)}</Typography>}
                            {trip.transporter && <RatingLine rating={trip.transporter.rating} rides={trip.transporter.completedJobs} size="caption" />}
                            {trip.isOwner && trip.stats && (
                                <Typography variant="caption" sx={{ display: "block", color: trip.stats.pending ? "#2563EB" : "text.secondary", fontWeight: trip.stats.pending ? 800 : 400 }}>
                                    {t("transporterApp.trips.ownerLine", "{{pending}} waiting · {{accepted}} accepted · {{views}} views", { pending: trip.stats.pending, accepted: trip.stats.accepted, views: trip.stats.views })}
                                </Typography>
                            )}
                        </Box>
                    </Stack>
                )}
            </CardActionArea>
            {footer}
        </Card>
    );
}
