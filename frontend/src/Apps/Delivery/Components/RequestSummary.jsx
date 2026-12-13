// src/Apps/Delivery/Components/RequestSummary.jsx
// What a delivery asks: pickup -> drop-off (with the people there when shown),
// when (urgent), what (category, size, weight), "buy for me", cash to
// collect, budget, note.

import { useTranslation } from "react-i18next";
import { Box, Chip, Stack, Typography } from "@mui/material";
import TripOriginRoundedIcon from "@mui/icons-material/TripOriginRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import ScaleRoundedIcon from "@mui/icons-material/ScaleRounded";
import ShoppingBasketOutlinedIcon from "@mui/icons-material/ShoppingBasketOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import TwoWheelerOutlinedIcon from "@mui/icons-material/TwoWheelerOutlined";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";

import { cityName, formatDateTime, kg, langOf, loadLabel, money, serviceLabel, vehicleLabel } from "../courierFormat";

export default function RequestSummary({ request, compact = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const line = (Icon, color, label, place) => (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
            <Icon sx={{ color, fontSize: 20, mt: 0.25 }} />
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
                <Typography sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{[place?.address, cityName(place?.city, lang)].filter(Boolean).join(", ")}</Typography>
                {!compact && (place?.contactName || place?.contactPhone) && (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
                        <PersonOutlineRoundedIcon sx={{ fontSize: 16 }} />
                        <Typography variant="caption">{place.contactName}</Typography>
                        {place.contactPhone && (
                            <Typography variant="caption" component="a" href={`tel:${place.contactPhone}`} dir="ltr" sx={{ color: "primary.main", fontWeight: 700 }}>
                                {place.contactPhone}
                            </Typography>
                        )}
                    </Stack>
                )}
            </Box>
        </Stack>
    );
    return (
        <Stack spacing={compact ? 1 : 1.5}>
            {line(TripOriginRoundedIcon, "#16A34A", t("deliveryApp.request.from", "From"), request.pickup)}
            <Box sx={{ borderInlineStart: "2px dashed var(--ms-CBD5E1)", height: compact ? 8 : 12, marginInlineStart: "9px" }} />
            {line(PlaceRoundedIcon, "#DC2626", t("deliveryApp.request.to", "To"), request.destination)}
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                {request.when === "scheduled" && request.scheduledAt ? (
                    <Chip size="small" color="info" variant="outlined" icon={<ScheduleRoundedIcon />} label={formatDateTime(request.scheduledAt, lang)} />
                ) : request.urgent ? (
                    <Chip size="small" color="error" icon={<BoltRoundedIcon />} label={t("deliveryApp.request.urgentShort", "Urgent")} />
                ) : (
                    <Chip size="small" color="warning" variant="outlined" icon={<BoltRoundedIcon />} label={t("deliveryApp.request.asap", "Now")} />
                )}
                {request.kind === "intercity" && <Chip size="small" variant="outlined" icon={<RouteRoundedIcon />} label={t("deliveryApp.areas.nearby", "To nearby towns")} />}
                {request.distanceKm != null && <Chip size="small" variant="outlined" label={`≈ ${request.distanceKm} km`} />}
                <Chip size="small" color="primary" icon={<Inventory2OutlinedIcon />} label={serviceLabel(t, request.category)} />
                <Chip size="small" variant="outlined" label={loadLabel(t, request.loadSize)} />
                {request.weightKg ? <Chip size="small" variant="outlined" icon={<ScaleRoundedIcon />} label={`≈ ${kg(t, request.weightKg, lang)}`} /> : null}
                {request.cashToCollect ? <Chip size="small" color="success" variant="outlined" icon={<PaymentsOutlinedIcon />} label={t("deliveryApp.request.cashShort", "Collect {{price}}", { price: money(t, request.cashToCollect, lang) })} /> : null}
                {request.vehicleType && <Chip size="small" variant="outlined" icon={<TwoWheelerOutlinedIcon />} label={vehicleLabel(t, request.vehicleType)} />}
                {request.budget ? <Chip size="small" variant="outlined" icon={<PaidOutlinedIcon />} label={t("deliveryApp.request.budgetShort", "Budget {{price}}", { price: money(t, request.budget, lang) })} /> : null}
            </Stack>
            {request.errand?.buy && (
                <Box sx={{ bgcolor: "tint.FDF2F8", border: "1px solid var(--ms-FBCFE8)", p: 1.5, borderRadius: 2 }}>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mb: 0.5 }}>
                        <ShoppingBasketOutlinedIcon sx={{ fontSize: 18, color: "#DB2777" }} />
                        <Typography sx={{ fontWeight: 800 }}>
                            {t("deliveryApp.request.buyLine", "Buy for the client · about {{price}}", { price: money(t, request.errand.amount || 0, lang) })}
                        </Typography>
                    </Stack>
                    {request.errand.shop && <Typography variant="body2" sx={{ color: "text.secondary" }}>{request.errand.shop}</Typography>}
                    {!compact && <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{request.errand.items}</Typography>}
                </Box>
            )}
            {!compact && request.description && (
                <Box sx={{ bgcolor: "neutral.50", border: "1px solid var(--ms-E2E8F0)", p: 1.5, borderRadius: 2 }}>
                    <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{request.description}</Typography>
                </Box>
            )}
            {!compact && request.note && (
                <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
                    <b>{t("deliveryApp.request.noteShort", "Note:")}</b> {request.note}
                </Typography>
            )}
        </Stack>
    );
}
