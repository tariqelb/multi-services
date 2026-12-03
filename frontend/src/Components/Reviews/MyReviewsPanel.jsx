// src/Components/Reviews/MyReviewsPanel.jsx
// My reviews in one service: received as a provider (worker, driver,
// owner...), received as a client, and the ones I gave. I can answer the
// reviews I received. Used on the Reviews pages ("My reviews") and in the
// "Reviews" tab of my profile pages.
// API: GET /api/reviews/:service/mine

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";

import axiosInstance from "../../api/axiosInstance";
import RatingSummary from "./RatingSummary";
import ReviewCard from "./ReviewCard";
import { serviceText } from "./reviewServices";

function Group({ title, summary, reviews = [], emptyText, person, onChanged }) {
    const { t, i18n } = useTranslation();
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 1.5 }}>
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{title}</Typography>
                {summary?.totalReviews > 0 && (
                    <Chip
                        size="small"
                        label={`★ ${summary.averageRating.toLocaleString(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} · ${t("reviews.count", "{{count}} reviews", { count: summary.totalReviews })}`}
                        sx={{ fontWeight: 700 }}
                    />
                )}
            </Stack>
            {summary?.totalReviews > 2 && (
                <Stack sx={{ mb: 2 }}>
                    <RatingSummary summary={summary} compact />
                </Stack>
            )}
            {reviews.length ? (
                <Stack spacing={1.25}>
                    {reviews.map((review) => (
                        <ReviewCard key={review.id} review={review} person={person ? person(review) : review.reviewer} onChanged={onChanged} />
                    ))}
                </Stack>
            ) : (
                <Typography sx={{ color: "text.secondary" }}>{emptyText}</Typography>
            )}
        </Paper>
    );
}

export default function MyReviewsPanel({ service, showClient = true }) {
    const { t } = useTranslation();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/reviews/${service}/mine`)
            .then(({ data: body }) => !cancelled && setData(body))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("reviews.loadFailed", "Unable to load the reviews.")));
        return () => {
            cancelled = true;
        };
    }, [service, t]);

    if (error) return <Alert severity="error">{error}</Alert>;
    if (!data) return <Stack sx={{ alignItems: "center", py: 6 }}><CircularProgress /></Stack>;

    const replace = (group) => (updated) =>
        setData((current) => ({ ...current, [group]: { ...current[group], reviews: current[group].reviews.map((review) => (review.id === updated.id ? updated : review)) } }));
    const none = t("reviews.none", "No review yet.");

    return (
        <Stack spacing={2.5}>
            <Group title={serviceText(t, service, "provider")} summary={data.asProvider.summary} reviews={data.asProvider.reviews} emptyText={none} onChanged={replace("asProvider")} />
            {showClient && <Group title={t("reviews.asClient", "As a client")} summary={data.asClient.summary} reviews={data.asClient.reviews} emptyText={none} onChanged={replace("asClient")} />}
            <Group title={t("reviews.given", "Reviews I gave")} reviews={data.given} emptyText={t("reviews.noneGiven", "You have not rated anyone yet.")} person={(review) => review.reviewer} />
        </Stack>
    );
}
