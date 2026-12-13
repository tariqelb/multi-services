// src/Apps/Driver/Components/RideSummary.jsx
// From -> to, when, passengers, luggage, note, distance; a parcel: what it is,
// where to collect it, who receives it; a booking: confirmed by the driver?

import { useTranslation } from "react-i18next";
import { Box, Chip, Stack, Typography } from "@mui/material";
import TripOriginRoundedIcon from "@mui/icons-material/TripOriginRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import GroupRoundedIcon from "@mui/icons-material/GroupRounded";
import LuggageRoundedIcon from "@mui/icons-material/LuggageRounded";
import StraightenRoundedIcon from "@mui/icons-material/StraightenRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import HourglassTopRoundedIcon from "@mui/icons-material/HourglassTopRounded";

import { formatDateTime, isParcel, langOf, parcelSizeLabel, placeText } from "../driverFormat";

const mapsLink = (place) => (place?.lat != null ? `https://www.google.com/maps?q=${place.lat},${place.lng}` : "");

export default function RideSummary({ request, showMapLinks = false, compact = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const line = (Icon, color, label, place) => (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
            <Icon sx={{ color, mt: 0.25, fontSize: 20 }} />
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>{label}</Typography>
                <Typography sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{placeText(place, lang)}</Typography>
                {showMapLinks && mapsLink(place) && (
                    <Typography component="a" variant="caption" href={mapsLink(place)} target="_blank" rel="noopener noreferrer" sx={{ color: "primary.main" }}>
                        {t("driverApp.ride.openMap", "Open in Google Maps")}
                    </Typography>
                )}
            </Box>
        </Stack>
    );

    const parcel = isParcel(request) ? request.parcel || {} : null;
    const confirmation = request.confirmation;

    return (
        <Stack spacing={compact ? 1 : 1.5}>
            {line(TripOriginRoundedIcon, "#16A34A", parcel ? t("driverApp.parcel.collectAt", "Collect the parcel at") : t("driverApp.ride.from", "Pickup"), request.pickup)}
            <Box sx={{ borderInlineStart: "2px dashed var(--ms-CBD5E1)", height: compact ? 8 : 12, marginInlineStart: "9px" }} />
            {line(PlaceRoundedIcon, "#DC2626", parcel ? t("driverApp.parcel.deliverTo", "Deliver to") : t("driverApp.ride.to", "Destination"), request.destination)}
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", pt: 0.5 }}>
                <Chip
                    size="small"
                    icon={request.when === "scheduled" ? <ScheduleRoundedIcon /> : <BoltRoundedIcon />}
                    label={request.when === "scheduled" ? formatDateTime(request.scheduledAt, lang) : t("driverApp.ride.now", "Now")}
                    color={request.when === "scheduled" ? "default" : "warning"}
                    variant="outlined"
                />
                <Chip size="small" variant="outlined" label={request.kind === "intercity" ? t("driverApp.ride.intercity", "City to city") : t("driverApp.ride.inCity", "Inside the city")} />
                {parcel ? (
                    <Chip size="small" color="secondary" icon={<Inventory2OutlinedIcon />} label={`${parcelSizeLabel(t, parcel.size)}${parcel.fragile ? ` · ${t("driverApp.parcel.fragileShort", "Fragile")}` : ""}`} />
                ) : (
                    <Chip size="small" variant="outlined" icon={<GroupRoundedIcon />} label={t("driverApp.ride.passengers", "{{count}} passenger(s)", { count: request.passengers })} />
                )}
                {confirmation && (
                    <Chip
                        size="small"
                        color={confirmation.confirmed ? "success" : "warning"}
                        variant={confirmation.confirmed ? "filled" : "outlined"}
                        icon={confirmation.confirmed ? <VerifiedRoundedIcon /> : <HourglassTopRoundedIcon />}
                        label={confirmation.confirmed ? t("driverApp.booking.confirmed", "Confirmed by the driver") : t("driverApp.booking.notConfirmed", "Waiting for the driver to confirm")}
                    />
                )}
                {request.luggage && <Chip size="small" variant="outlined" icon={<LuggageRoundedIcon />} label={t("driverApp.ride.luggage", "Luggage")} />}
                {request.distanceKm != null && <Chip size="small" variant="outlined" icon={<StraightenRoundedIcon />} label={t("driverApp.ride.distance", "≈ {{km}} km", { km: request.distanceKm })} />}
            </Stack>
            {parcel && (
                <Box sx={{ bgcolor: "tint.F5F3FF", border: "1px solid var(--ms-DDD6FE)", p: 1.5, borderRadius: 2 }}>
                    <Typography sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>{parcel.description}</Typography>
                    {parcel.pickupNote && (
                        <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
                            <b>{t("driverApp.parcel.pickupNoteShort", "Where to collect it:")}</b> {parcel.pickupNote}
                        </Typography>
                    )}
                    {parcel.recipientName && (
                        <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: "anywhere" }}>
                            <b>{t("driverApp.parcel.recipient", "Recipient:")}</b> {parcel.recipientName}
                            {parcel.recipientPhone && (
                                <>
                                    {" · "}
                                    <Box component="a" href={`tel:${parcel.recipientPhone}`} dir="ltr" sx={{ color: "primary.main", fontWeight: 700 }}>
                                        {parcel.recipientPhone}
                                    </Box>
                                </>
                            )}
                        </Typography>
                    )}
                </Box>
            )}
            {request.note && (
                <Typography variant="body2" sx={{ color: "text.secondary", bgcolor: "neutral.50", p: 1.25, borderRadius: 2, overflowWrap: "anywhere" }}>
                    “{request.note}”
                </Typography>
            )}
        </Stack>
    );
}
