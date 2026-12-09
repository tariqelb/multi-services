// src/Apps/Restaurants/Components/RatingLine.jsx
// "★ 4.6 (23 reviews)", or "New" before the first review.

import { useTranslation } from "react-i18next";
import { Stack, Typography } from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";

export default function RatingLine({ rating, size = "small" }) {
    const { t } = useTranslation();
    const big = size !== "small";
    if (!rating?.count) {
        return <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>{t("restaurantApp.rating.new", "New")}</Typography>;
    }
    return (
        <Stack direction="row" spacing={0.4} sx={{ alignItems: "center" }}>
            <StarRoundedIcon sx={{ fontSize: big ? 20 : 17, color: "#F59E0B" }} />
            <Typography sx={{ fontWeight: 800, fontSize: big ? "1rem" : "0.85rem" }}>{Number(rating.average).toFixed(1)}</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("restaurantApp.rating.count", "({{count}} reviews)", { count: rating.count })}</Typography>
        </Stack>
    );
}
