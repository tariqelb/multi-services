// src/Apps/Transporter/Components/RatingLine.jsx
// "★ 4.8 (23)" or "New" when nobody rated yet.

import { Stack, Typography } from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { useTranslation } from "react-i18next";

export default function RatingLine({ rating, rides = null, size = "body2" }) {
    const { t } = useTranslation();
    const count = rating?.count || 0;
    return (
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary", whiteSpace: "nowrap", flexWrap: "nowrap" }}>
            <StarRoundedIcon sx={{ fontSize: 18, color: count ? "#F59E0B" : "#CBD5E1" }} />
            <Typography variant={size} sx={{ fontWeight: 700, color: "text.primary" }}>
                {count ? rating.average.toFixed(1) : t("transporterApp.rating.new", "New")}
            </Typography>
            {count > 0 && <Typography variant={size}>({count})</Typography>}
            {rides !== null && (
                <Typography variant={size}>· {t("transporterApp.rating.jobs", "{{count}} jobs", { count: rides })}</Typography>
            )}
        </Stack>
    );
}
