// src/Apps/Transporter/Components/RequestSummary.jsx
// What a transport request asks: from -> to (floors, lift), when, what
// (category, description, weight, size), helpers, extras, budget, note.

import { useTranslation } from "react-i18next";
import { Box, Chip, Stack, Typography } from "@mui/material";
import TripOriginRoundedIcon from "@mui/icons-material/TripOriginRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";

import { cityName, extraLabel, floorText, formatDateTime, kg, langOf, loadLabel, money, serviceLabel, vehicleLabel } from "../transporterFormat";

export default function RequestSummary({ request, compact = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const line = (Icon, color, label, place) => (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
            <Icon sx={{ color, fontSize: 20, mt: 0.25 }} />
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
                <Typography sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{[place?.address, cityName(place?.city, lang)].filter(Boolean).join(", ")}</Typography>
                {!compact && <Typography variant="caption" sx={{ color: "text.secondary" }}>{floorText(t, place)}</Typography>}
            </Box>
        </Stack>
    );
    return (
        <Stack spacing={compact ? 1 : 1.5}>
            {line(TripOriginRoundedIcon, "#16A34A", t("transporterApp.request.from", "From"), request.pickup)}
            <Box sx={{ borderInlineStart: "2px dashed var(--ms-CBD5E1)", height: compact ? 8 : 12, marginInlineStart: "9px" }} />
            {line(PlaceRoundedIcon, "#DC2626", t("transporterApp.request.to", "To"), request.destination)}
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                {request.when === "scheduled" && request.scheduledAt ? (
                    <Chip size="small" color="info" variant="outlined" icon={<ScheduleRoundedIcon />} label={`${formatDateTime(request.scheduledAt, lang)}${request.flexibleDate ? ` · ${t("transporterApp.request.flexibleShort", "flexible")}` : ""}`} />
                ) : (
                    <Chip size="small" color="warning" variant="outlined" icon={<BoltRoundedIcon />} label={t("transporterApp.request.asap", "As soon as possible")} />
                )}
                <Chip size="small" variant="outlined" icon={<RouteRoundedIcon />} label={request.kind === "intercity" ? t("transporterApp.areas.intercity", "City to city") : t("transporterApp.areas.city", "Inside the city")} />
                {request.distanceKm != null && <Chip size="small" variant="outlined" label={`≈ ${request.distanceKm} km`} />}
                <Chip size="small" color="primary" icon={<Inventory2OutlinedIcon />} label={serviceLabel(t, request.category)} />
                <Chip size="small" variant="outlined" label={loadLabel(t, request.loadSize)} />
                {request.weightKg ? <Chip size="small" variant="outlined" icon={<ScaleRoundedIcon />} label={`≈ ${kg(t, request.weightKg, lang)}`} /> : null}
                {request.helpersNeeded > 0 && <Chip size="small" variant="outlined" icon={<GroupsRoundedIcon />} label={t("transporterApp.request.helpersNeeded", "{{count}} helpers needed", { count: request.helpersNeeded })} />}
                {(request.extras || []).map((value) => <Chip key={value} size="small" variant="outlined" label={extraLabel(t, value)} />)}
                {request.vehicleType && <Chip size="small" variant="outlined" icon={<LocalShippingOutlinedIcon />} label={vehicleLabel(t, request.vehicleType)} />}
                {request.budget ? <Chip size="small" variant="outlined" icon={<PaidOutlinedIcon />} label={t("transporterApp.request.budgetShort", "Budget {{price}}", { price: money(t, request.budget, lang) })} /> : null}
            </Stack>
            {!compact && request.description && (
                <Box sx={{ bgcolor: "tint.F0F9FF", border: "1px solid var(--ms-BAE6FD)", p: 1.5, borderRadius: 2 }}>
                    <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{request.description}</Typography>
                </Box>
            )}
            {!compact && request.note && (
                <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
                    <b>{t("transporterApp.request.noteShort", "Note:")}</b> {request.note}
                </Typography>
            )}
        </Stack>
    );
}
