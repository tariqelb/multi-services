// src/Apps/DailyWorker/Reviews/WorkerReviewsPage.jsx
// /daily-worker/reviews — workers ranked by their clients' reviews, best
// first (same page as the property and vehicle Reviews). A row opens the
// worker's page.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Chip, Stack } from "@mui/material";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";

import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import ReviewsRanking from "../../../Components/Reviews/ReviewsRanking";

export default function WorkerReviewsPage() {
    const { t, i18n } = useTranslation();
    const [summary, setSummary] = useState(null);
    return (
        <Box sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto", width: "100%", boxSizing: "border-box" }}>
            <PageHeader
                icon={<ReviewsOutlinedIcon />}
                title={t("workersApp.reviewsPage.title", "Workers' reviews")}
                subtitle={t("workersApp.reviewsPage.subtitle", "See how plumbers, electricians, painters and other workers are rated by their clients before you call them.")}
                action={
                    summary?.totalReviews ? (
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
                            <Chip variant="outlined" label={t("reviewsRanking.siteAverage", "Average {{value}} / 5", { value: summary.averageRating.toLocaleString(i18n.language, { minimumFractionDigits: 1 }) })} />
                            <Chip variant="outlined" label={t("reviewsRanking.totalReviews", "{{count}} reviews", { count: summary.totalReviews })} />
                        </Stack>
                    ) : null
                }
            />
            <ReviewsRanking
                apiPath="/workers/reviews/ranking"
                linkOf={(user) => (user.profileId ? `/daily-worker/${user.profileId}` : null)}
                searchTitle={t("workersApp.reviewsPage.search", "Find a worker")}
                rankedLabel={(count) => t("workersApp.reviewsPage.ranked", "{{count}} rated workers, best first", { count })}
                onSummary={setSummary}
            />
        </Box>
    );
}
