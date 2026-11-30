// src/Apps/Driver/Trips/TripCard.jsx
// One shared city to city trip: route, departure, price per person, places left, driver.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import EastRoundedIcon from "@mui/icons-material/EastRounded";
import EventSeatRoundedIcon from "@mui/icons-material/EventSeatRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";

import DriverAvatar from "../Components/DriverAvatar";
import RatingLine from "../Components/RatingLine";
import { cityName, formatDateTime, fullName, langOf, money } from "../driverFormat";

const STATUS_COLORS = { open: "#16A34A", full: "#D97706", departed: "#2563EB", completed: "#64748B", cancelled: "#DC2626" };

export default function TripCard({ trip, onClick }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const color = STATUS_COLORS[trip.status] || "#64748B";
    return (
        <Card variant="outlined" sx={{ borderRadius: "16px", height: "100%" }}>
            <CardActionArea onClick={onClick} sx={{ p: 2, height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Typography sx={{ fontWeight: 900, fontSize: "1.1rem" }} noWrap>{cityName(trip.fromCity, lang)}</Typography>
                    <EastRoundedIcon sx={{ color: "text.secondary", transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />
                    <Typography sx={{ fontWeight: 900, fontSize: "1.1rem" }} noWrap>{cityName(trip.toCity, lang)}</Typography>
                    <Box sx={{ flex: 1 }} />
                    <Chip size="small" label={t(`driverApp.trips.status.${trip.status}`, trip.status)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                </Stack>
                <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1, flexWrap: "wrap", color: "text.secondary" }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <ScheduleRoundedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2">{formatDateTime(trip.departureAt, lang)}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <EventSeatRoundedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2">{t("driverApp.trips.placesLeft", "{{count}} place(s) left", { count: trip.placesLeft })}</Typography>
                    </Stack>
                </Stack>
                {trip.meetingPoint && <Typography variant="body2" sx={{ mt: 0.75 }} noWrap>{trip.meetingPoint}</Typography>}
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mt: "auto", pt: 1.5 }}>
                    {trip.driver && <DriverAvatar person={trip.driver} size={36} />}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        {trip.driver && <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{fullName(trip.driver)}</Typography>}
                        {trip.driver && <RatingLine rating={trip.driver.rating} size="caption" />}
                        {trip.myPlaces > 0 && <Chip size="small" color="success" label={t("driverApp.trips.youJoined", "You booked {{count}} place(s)", { count: trip.myPlaces })} />}
                        {trip.isDriver && <Chip size="small" color="primary" label={t("driverApp.trips.passengers", "{{count}} passenger(s)", { count: trip.passengersCount })} />}
                    </Box>
                    <Box sx={{ textAlign: "end" }}>
                        <Typography sx={{ fontWeight: 900, fontSize: "1.2rem" }}>{money(t, trip.pricePerPerson, lang)}</Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("driverApp.trips.perPerson", "per person")}</Typography>
                    </Box>
                </Stack>
            </CardActionArea>
        </Card>
    );
}
