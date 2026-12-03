// src/Apps/Transporter/Components/ReviewsList.jsx
// Ratings received by a transporter: average, and the latest comments.

import { useTranslation } from "react-i18next";
import { Avatar, Box, Rating, Stack, Typography } from "@mui/material";

import getImageUrl from "../../../utils/getImageUrl";
import { formatDateTime, langOf } from "../transporterFormat";

export default function ReviewsList({ summary }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    if (!summary?.totalReviews) {
        return <Typography sx={{ color: "text.secondary" }}>{t("transporterApp.reviews.none", "No rating yet.")}</Typography>;
    }
    return (
        <Stack spacing={2}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                <Typography sx={{ fontWeight: 900, fontSize: "2rem" }}>{summary.averageRating.toFixed(1)}</Typography>
                <Box>
                    <Rating value={summary.averageRating} precision={0.5} readOnly />
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {t("transporterApp.reviews.count", "{{count}} ratings", { count: summary.totalReviews })}
                    </Typography>
                </Box>
            </Stack>
            {summary.reviews.map((review) => (
                <Stack key={review.id} direction="row" spacing={1.5}>
                    <Avatar src={review.reviewer?.profileImage ? getImageUrl(review.reviewer.profileImage) : undefined} sx={{ width: 36, height: 36 }}>
                        {String(review.reviewer?.firstName || "?").charAt(0)}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <Typography sx={{ fontWeight: 700 }}>{[review.reviewer?.firstName, review.reviewer?.lastName].filter(Boolean).join(" ")}</Typography>
                            <Rating size="small" value={review.rating} readOnly />
                        </Stack>
                        {review.comment && <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{review.comment}</Typography>}
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{formatDateTime(review.createdAt, lang)}</Typography>
                    </Box>
                </Stack>
            ))}
        </Stack>
    );
}
