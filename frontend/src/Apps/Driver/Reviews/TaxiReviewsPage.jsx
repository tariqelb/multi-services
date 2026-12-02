// src/Apps/Driver/Reviews/TaxiReviewsPage.jsx
//
// /driver/reviews — Taxi reviews:
//   ?tab=best (default)  taxi drivers ranked by their clients' ratings
//   ?tab=mine            my ratings: received as a driver, as a client, and given

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Chip, CircularProgress, Paper, Rating, Stack, Tab, Tabs, Typography } from "@mui/material";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import ReviewsRanking from "../../../Components/Reviews/ReviewsRanking";
import DriverAvatar from "../Components/DriverAvatar";
import { formatDateTime, langOf } from "../driverFormat";

function ReviewItem({ review, onOpen }) {
    const { i18n } = useTranslation();
    const lang = langOf(i18n);
    const name = [review.person?.firstName, review.person?.lastName].filter(Boolean).join(" ");
    return (
        <Paper variant="outlined" onClick={onOpen} sx={{ p: 1.75, borderRadius: "14px", cursor: onOpen ? "pointer" : "default", "&:hover": onOpen ? { borderColor: "primary.main" } : {} }}>
            <Stack direction="row" spacing={1.5}>
                <DriverAvatar person={review.person || {}} size={40} />
                <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Typography sx={{ fontWeight: 700 }}>{name || "—"}</Typography>
                        <Rating size="small" value={review.rating} readOnly />
                    </Stack>
                    {review.comment && <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{review.comment}</Typography>}
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{formatDateTime(review.createdAt, lang)}</Typography>
                </Box>
            </Stack>
        </Paper>
    );
}

function Group({ title, summary, reviews, emptyText, linkOf }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 1.5 }}>
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{title}</Typography>
                {summary && summary.totalReviews > 0 && (
                    <Chip size="small" label={`★ ${summary.averageRating.toFixed(1)} · ${t("driverApp.reviews.count", "{{count}} ratings", { count: summary.totalReviews })}`} sx={{ fontWeight: 700 }} />
                )}
            </Stack>
            {reviews.length ? (
                <Stack spacing={1.25}>
                    {reviews.map((review) => {
                        const link = linkOf?.(review);
                        return <ReviewItem key={review.id} review={review} onOpen={link ? () => navigate(link) : undefined} />;
                    })}
                </Stack>
            ) : (
                <Typography sx={{ color: "text.secondary" }}>{emptyText}</Typography>
            )}
        </Paper>
    );
}

function MyReviews() {
    const { t } = useTranslation();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/driver/reviews/mine")
            .then(({ data: body }) => !cancelled && setData(body))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("driverApp.reviews.loadFailed", "Unable to load your reviews.")));
        return () => {
            cancelled = true;
        };
    }, [t]);

    if (error) return <Alert severity="error">{error}</Alert>;
    if (!data) return <Stack sx={{ alignItems: "center", py: 6 }}><CircularProgress /></Stack>;
    const rideLink = (review) => (review.rideId ? `/driver/rides/${review.rideId}` : review.tripId ? `/driver/trips/${review.tripId}` : null);

    return (
        <Stack spacing={2.5}>
            <Group title={t("driverApp.reviews.asDriver", "As a taxi driver")} summary={data.asDriver} reviews={data.asDriver.reviews} emptyText={t("driverApp.reviews.none", "No rating yet.")} linkOf={rideLink} />
            <Group title={t("driverApp.reviews.asClient", "As a client")} summary={data.asClient} reviews={data.asClient.reviews} emptyText={t("driverApp.reviews.none", "No rating yet.")} linkOf={rideLink} />
            <Group title={t("driverApp.reviews.given", "Ratings I gave")} reviews={data.given} emptyText={t("driverApp.reviews.noneGiven", "You have not rated anyone yet.")} linkOf={rideLink} />
        </Stack>
    );
}

export default function TaxiReviewsPage() {
    const { t, i18n } = useTranslation();
    const [params, setParams] = useSearchParams();
    const tab = params.get("tab") === "mine" ? "mine" : "best";
    const [summary, setSummary] = useState(null);

    return (
        <Box sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto", width: "100%", boxSizing: "border-box" }}>
            <PageHeader
                icon={<ReviewsOutlinedIcon />}
                title={t("driverApp.reviews.title", "Taxi reviews")}
                subtitle={t("driverApp.reviews.subtitle", "Taxi drivers rated by their clients after each ride. Choose a driver you can trust.")}
                action={
                    tab === "best" && summary?.totalReviews ? (
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
                            <Chip variant="outlined" label={t("reviewsRanking.siteAverage", "Average {{value}} / 5", { value: summary.averageRating.toLocaleString(i18n.language, { minimumFractionDigits: 1 }) })} />
                            <Chip variant="outlined" label={t("reviewsRanking.totalReviews", "{{count}} reviews", { count: summary.totalReviews })} />
                        </Stack>
                    ) : null
                }
            />
            <Tabs value={tab} onChange={(_, value) => setParams(value === "best" ? {} : { tab: value })} sx={{ mb: 2 }}>
                <Tab value="best" label={t("driverApp.reviews.tabBest", "Best taxi drivers")} />
                <Tab value="mine" label={t("driverApp.reviews.tabMine", "My reviews")} />
            </Tabs>
            {tab === "best" ? (
                <ReviewsRanking
                    apiPath="/driver/reviews/ranking"
                    linkOf={(user) => (user.profileId ? `/driver/${user.profileId}` : null)}
                    searchTitle={t("driverApp.reviews.search", "Find a taxi driver")}
                    rankedLabel={(count) => t("driverApp.reviews.ranked", "{{count}} rated taxi drivers, best first", { count })}
                    onSummary={setSummary}
                />
            ) : (
                <MyReviews />
            )}
        </Box>
    );
}
