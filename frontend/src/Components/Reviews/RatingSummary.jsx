// src/Components/Reviews/RatingSummary.jsx
// Average, stars, bars 5..1, how many are verified (deal) reviews, and the
// average of each detail (punctuality, quality...). Same block in every service.

import { useTranslation } from "react-i18next";
import { Box, Chip, LinearProgress, Rating, Stack, Typography } from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";

import { criteriaLabel } from "./reviewServices";

export default function RatingSummary({ summary, compact = false }) {
    const { t, i18n } = useTranslation();
    const total = summary?.totalReviews || 0;
    const average = summary?.averageRating || 0;
    const number = (value) => Number(value || 0).toLocaleString(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const criteria = Object.entries(summary?.criteria || {});

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 2, sm: 4 }} sx={{ alignItems: { sm: "center" } }}>
                <Box sx={{ textAlign: "center", minWidth: 140 }}>
                    <Typography sx={{ fontSize: compact ? 36 : 44, fontWeight: 800, lineHeight: 1 }}>{total ? number(average) : "–"}</Typography>
                    <Rating value={average} precision={0.1} readOnly sx={{ mt: 0.5 }} />
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {t("reviews.count", "{{count}} reviews", { count: total })}
                    </Typography>
                </Box>
                <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                    {[5, 4, 3, 2, 1].map((stars) => {
                        const count = summary?.distribution?.[stars] || 0;
                        return (
                            <Stack key={stars} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                <Typography variant="body2" sx={{ width: 14, textAlign: "end", fontWeight: 700 }}>
                                    {stars}
                                </Typography>
                                <StarRoundedIcon sx={{ fontSize: 16, color: "#F59E0B" }} />
                                <LinearProgress
                                    variant="determinate"
                                    value={total ? (count / total) * 100 : 0}
                                    sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "neutral.100", "& .MuiLinearProgress-bar": { bgcolor: "#F59E0B", borderRadius: 4 } }}
                                />
                                <Typography variant="caption" sx={{ width: 28, color: "text.secondary" }}>
                                    {count}
                                </Typography>
                            </Stack>
                        );
                    })}
                </Stack>
            </Stack>
            {total > 0 && (
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                    {summary?.kinds?.deal > 0 && (
                        <Chip size="small" color="success" variant="outlined" icon={<VerifiedRoundedIcon />} label={t("reviews.verifiedCount", "{{count}} after a deal", { count: summary.kinds.deal })} />
                    )}
                    {summary?.kinds?.profile > 0 && <Chip size="small" variant="outlined" label={t("reviews.profileCount", "{{count}} on the profile", { count: summary.kinds.profile })} />}
                </Stack>
            )}
            {!compact && criteria.length > 0 && (
                <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 250px), 1fr))" }}>
                    {criteria.map(([key, value]) => (
                        <Stack key={key} direction="row" spacing={1} sx={{ alignItems: "center", p: 1, borderRadius: 2, bgcolor: "neutral.50", minWidth: 0 }}>
                            <Typography variant="body2" sx={{ flex: 1, minWidth: 0, fontWeight: 600 }} noWrap>
                                {criteriaLabel(t, key)}
                            </Typography>
                            <Rating value={value.average} precision={0.1} readOnly size="small" />
                            <Typography variant="body2" sx={{ fontWeight: 800, width: 30, textAlign: "end" }}>
                                {number(value.average)}
                            </Typography>
                        </Stack>
                    ))}
                </Box>
            )}
        </Stack>
    );
}
