// src/Apps/Companies/Components/RatingLine.jsx
// ★ 4.8 (12) · 30 jobs done — or "New".

import { useTranslation } from "react-i18next";
import { Stack, Typography } from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";

export default function RatingLine({ rating, done = 0 }) {
    const { t } = useTranslation();
    return (
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
            <StarRoundedIcon sx={{ fontSize: 17, color: rating?.count ? "#F59E0B" : "#CBD5E1" }} />
            <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                {rating?.count ? `${Number(rating.average).toFixed(1)} (${rating.count})` : t("companyApp.rating.new", "New")}
                {done ? ` · ${t("companyApp.rating.done", "{{count}} jobs done", { count: done })}` : ""}
            </Typography>
        </Stack>
    );
}
