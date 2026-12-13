// src/Apps/DailyWorker/WorkerMap/WorkerMapCard.jsx
// Card shown when hovering a worker marker (same size as the vehicle map card).
// Rendered in a MapLibre popup: no router links inside, the button calls onViewDetails.

import { useTranslation } from "react-i18next";
import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";

import getImageUrl from "../../../utils/getImageUrl";
import WorkerAvatar from "../Components/WorkerAvatar";
import { cityName, experienceText, fullName, priceText, workplaceLabel } from "../workerFormat";
import { langOf, tradeName } from "../workerOptions";

export default function WorkerMapCard({ worker, options, onViewDetails }) {
    const { t, i18n } = useTranslation();
    if (!worker) return null;

    const lang = langOf(i18n);
    const other = t("workersApp.trade.other", "Other");
    const trades = worker.trades.map((offer) => tradeName(options, offer, lang, other)).filter(Boolean);
    const isWorkshop = worker.kind === "workshop";
    const placeImage = isWorkshop ? getImageUrl(worker.workplace?.image) : "";
    const place = isWorkshop
        ? [workplaceLabel(t, worker.workplace?.kind), worker.workplace?.name].filter(Boolean).join(" · ")
        : t("workersApp.map.areaNote", "Approximate area");

    return (
        <Box sx={{ width: 260, overflow: "hidden", bgcolor: "background.paper", borderRadius: 2, color: "#1f2937" }}>
            {placeImage && <Box component="img" src={placeImage} alt={place} sx={{ width: "100%", height: 120, objectFit: "cover", display: "block" }} />}

            <Box sx={{ p: 1.5 }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mt: placeImage ? -4.5 : 0 }}>
                    <WorkerAvatar src={worker.profileImage} gender={worker.gender} name={fullName(worker)} size={placeImage ? 58 : 48} />
                    <Box sx={{ minWidth: 0, pt: placeImage ? 3 : 0 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }} noWrap>
                            {fullName(worker)}
                        </Typography>
                        <Typography sx={{ color: "text.secondary", fontSize: 12 }} noWrap>
                            {cityName(worker.baseCity, lang)}
                            {worker.rating?.totalReviews > 0 ? ` · ★ ${worker.rating.averageRating.toFixed(1)} (${worker.rating.totalReviews})` : ""}
                        </Typography>
                    </Box>
                </Stack>

                <Typography sx={{ fontWeight: 600, fontSize: 13, mt: 1 }}>
                    {trades.slice(0, 2).join(" · ")}
                    {trades.length > 2 ? ` +${trades.length - 2}` : ""}
                </Typography>
                {worker.experienceYears > 0 && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{experienceText(t, worker.experienceYears)}</Typography>}

                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.75, fontSize: 12, fontWeight: 600, color: isWorkshop ? "tintText.1D4ED8" : "tintText.A16207" }}>
                    {isWorkshop ? <StorefrontOutlinedIcon sx={{ fontSize: 15 }} /> : <PlaceOutlinedIcon sx={{ fontSize: 15 }} />}
                    <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {place}
                    </Box>
                </Box>

                <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", mt: 1 }}>
                    <Typography sx={{ fontWeight: 700, color: "primary.main", fontSize: 14 }}>{priceText(t, worker, lang)}</Typography>
                    <Chip
                        size="small"
                        color={worker.availableNow ? "success" : "default"}
                        variant="outlined"
                        label={worker.availableNow ? t("workersApp.availability.available", "Available") : t("workersApp.availability.busy", "Busy")}
                    />
                </Stack>

                <Button fullWidth size="small" variant="contained" onClick={onViewDetails} sx={{ mt: 1.5 }}>
                    {t("workersApp.map.viewProfile", "View profile")}
                </Button>
            </Box>
        </Box>
    );
}
