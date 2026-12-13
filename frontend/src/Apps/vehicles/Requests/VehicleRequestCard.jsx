// src/Apps/vehicles/Requests/VehicleRequestCard.jsx
// One vehicle request in a list (board, my requests, admin): what, where, budget,
// facts, message, status and an action area.
// Spare part requests can have photos: the first one replaces the icon;
// showPhotos (details page) adds every photo under the text.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import DirectionsCarOutlinedIcon from "@mui/icons-material/DirectionsCarOutlined";
import TwoWheelerOutlinedIcon from "@mui/icons-material/TwoWheelerOutlined";
import BuildOutlinedIcon from "@mui/icons-material/BuildOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import ScheduleOutlinedIcon from "@mui/icons-material/ScheduleOutlined";

import getImageUrl from "../../../utils/getImageUrl";
import { REQUEST_COLOR, budgetLabel, cityName, daysLeft, requestFacts, requestTitle } from "./vehicleRequestOptions";

const ICONS = { car: DirectionsCarOutlinedIcon, moto: TwoWheelerOutlinedIcon, part: BuildOutlinedIcon };
const STATUS_COLORS = { active: "success", closed: "default", expired: "warning" };

export function VehicleRequestStatusChip({ request }) {
    const { t } = useTranslation();
    return <Chip size="small" color={STATUS_COLORS[request.status] || "default"} label={t(`requests.status.${request.status}`, request.status)} sx={{ fontWeight: 700 }} />;
}

export default function VehicleRequestCard({ request, onClick, badges = null, footer = null, showPhotos = false }) {
    const { t, i18n } = useTranslation();
    const color = REQUEST_COLOR;
    const Icon = ICONS[request.vehicleCategory] || DirectionsCarOutlinedIcon;
    const facts = requestFacts(t, request, i18n.language);
    const left = daysLeft(request);
    const photos = (request.images || []).map((image) => getImageUrl(image)).filter(Boolean);

    const body = (
        <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
            <Stack direction="row" spacing={1.75} sx={{ alignItems: "flex-start" }}>
                {photos.length ? (
                    <Box
                        role="img"
                        aria-label={requestTitle(t, request)}
                        sx={{
                            position: "relative",
                            width: 64,
                            height: 64,
                            flexShrink: 0,
                            borderRadius: "12px",
                            backgroundImage: `url(${photos[0]})`,
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                            border: "1px solid var(--ms-E2E8F0)",
                        }}
                    >
                        {photos.length > 1 && (
                            <Box component="span" sx={{ position: "absolute", insetInlineEnd: 4, bottom: 4, px: 0.6, borderRadius: 1, fontSize: 11, fontWeight: 700, color: "#fff", bgcolor: "rgba(15,23,42,.7)" }}>
                                +{photos.length - 1}
                            </Box>
                        )}
                    </Box>
                ) : (
                    <Box
                        sx={{
                            width: 46,
                            height: 46,
                            flexShrink: 0,
                            borderRadius: "12px",
                            display: "grid",
                            placeItems: "center",
                            color,
                            bgcolor: alpha(color, 0.1),
                        }}
                    >
                        <Icon />
                    </Box>
                )}

                <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}>
                        {request.vehicleCategory !== "part" && (
                            <Chip size="small" label={t(`requests.wantTo.vehicle.${request.transaction}`)} sx={{ fontWeight: 700, color, bgcolor: alpha(color, 0.1) }} />
                        )}
                        <VehicleRequestStatusChip request={request} />
                        {badges}
                    </Stack>

                    <Typography sx={{ fontWeight: 800, color: "neutral.900", lineHeight: 1.35 }}>{requestTitle(t, request)}</Typography>
                    <Typography sx={{ fontWeight: 700, color, mt: 0.25 }}>{budgetLabel(t, request, i18n.language)}</Typography>

                    {facts.length > 0 && (
                        <Typography variant="body2" sx={{ color: "neutral.600", mt: 0.5 }}>
                            {facts.join(" · ")}
                        </Typography>
                    )}

                    {request.message && (
                        <Typography
                            variant="body2"
                            dir="auto"
                            sx={{
                                mt: 1,
                                color: "neutral.700",
                                fontStyle: "italic",
                                display: "-webkit-box",
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: "vertical",
                                overflow: "hidden",
                            }}
                        >
                            “{request.message}”
                        </Typography>
                    )}

                    {showPhotos && photos.length > 0 && (
                        <Stack direction="row" useFlexGap sx={{ mt: 1.5, gap: 1, flexWrap: "wrap" }}>
                            {photos.map((src, index) => (
                                <Box
                                    key={src}
                                    component="a"
                                    href={src}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={t("requests.details.photo", "Photo {{number}}", { number: index + 1 })}
                                    sx={{ width: { xs: 88, sm: 112 }, height: { xs: 88, sm: 112 }, borderRadius: "12px", backgroundImage: `url(${src})`, backgroundSize: "cover", backgroundPosition: "center", border: "1px solid var(--ms-E2E8F0)" }}
                                />
                            ))}
                        </Stack>
                    )}

                    <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1.25, color: "neutral.500", flexWrap: "wrap" }}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <PlaceOutlinedIcon sx={{ fontSize: 16 }} />
                            <Typography variant="caption">{[request.neighborhoods, cityName(t, request.city)].filter(Boolean).join(", ")}</Typography>
                        </Stack>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <ScheduleOutlinedIcon sx={{ fontSize: 16 }} />
                            <Typography variant="caption">
                                {new Date(request.createdAt).toLocaleDateString(i18n.language)}
                                {request.status === "active" ? ` · ${t("requests.daysLeft", "{{count}} days left", { count: left })}` : ""}
                            </Typography>
                        </Stack>
                    </Stack>
                </Box>
            </Stack>
        </Box>
    );

    return (
        <Card variant="outlined" sx={{ borderRadius: "16px", borderInlineStart: `4px solid ${color}`, overflow: "hidden" }}>
            {onClick ? <CardActionArea onClick={onClick}>{body}</CardActionArea> : body}
            {footer && <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2, pt: 0 }}>{footer}</Box>}
        </Card>
    );
}
