// src/Apps/Driver/Components/RideListItem.jsx
// One ride / request in a list (my rides, requests for drivers).

import { useTranslation } from "react-i18next";
import { Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import TripOriginRoundedIcon from "@mui/icons-material/TripOriginRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";

import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";

import { formatDateTime, isParcel, langOf, money, parcelSizeLabel, placeText, requestStatusLabel, toneOf } from "../driverFormat";

const TONE_COLORS = { info: "#2563EB", success: "#16A34A", warning: "#D97706", error: "#DC2626", default: "#64748B" };

export default function RideListItem({ request, onClick, extra = null, badge = null, number = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const color = TONE_COLORS[toneOf(request)];
    return (
        <Card variant="outlined" sx={{ borderRadius: "14px", borderInlineStart: `4px solid ${color}` }}>
            <CardActionArea onClick={onClick} sx={{ p: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" } }}>
                    <Stack spacing={0.75} sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            {number != null && (
                                <Typography component="span" sx={{ width: 22, height: 22, borderRadius: "50%", bgcolor: "#16A34A", color: "#fff", fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center", flexShrink: 0 }}>
                                    {number}
                                </Typography>
                            )}
                            <TripOriginRoundedIcon sx={{ fontSize: 16, color: "#16A34A" }} />
                            <Typography sx={{ fontWeight: 700 }} noWrap>{placeText(request.pickup, lang)}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <PlaceRoundedIcon sx={{ fontSize: 16, color: "#DC2626" }} />
                            <Typography sx={{ fontWeight: 700 }} noWrap>{placeText(request.destination, lang)}</Typography>
                        </Stack>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {[
                                request.when === "scheduled" ? formatDateTime(request.scheduledAt, lang) : t("driverApp.ride.now", "Now"),
                                request.kind === "intercity" ? t("driverApp.ride.intercity", "City to city") : t("driverApp.ride.inCity", "Inside the city"),
                                isParcel(request) ? "" : t("driverApp.ride.passengers", "{{count}} passenger(s)", { count: request.passengers }),
                                request.distanceKm != null ? t("driverApp.ride.distance", "≈ {{km}} km", { km: request.distanceKm }) : "",
                            ]
                                .filter(Boolean)
                                .join(" · ")}
                        </Typography>
                        {extra}
                    </Stack>
                    <Stack spacing={0.75} sx={{ alignItems: { xs: "flex-start", sm: "flex-end" } }}>
                        <Chip size="small" label={requestStatusLabel(t, request)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                        {isParcel(request) && <Chip size="small" color="secondary" variant="outlined" icon={<Inventory2OutlinedIcon />} label={parcelSizeLabel(t, request.parcel?.size)} />}
                        {!isParcel(request) && request.when === "scheduled" && <Chip size="small" variant="outlined" icon={<ScheduleRoundedIcon />} label={t("driverApp.booking.booked", "Booked")} />}
                        {request.price != null && <Typography sx={{ fontWeight: 900 }}>{money(t, request.price, lang)}</Typography>}
                        {badge}
                    </Stack>
                </Stack>
            </CardActionArea>
        </Card>
    );
}
