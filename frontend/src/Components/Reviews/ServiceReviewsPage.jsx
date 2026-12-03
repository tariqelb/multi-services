// src/Components/Reviews/ServiceReviewsPage.jsx
//
// The Reviews page of a service, the same in every service:
//   ?tab=best (default)  providers ranked by their clients' ratings
//   ?tab=mine            my reviews: received (as provider, as client) and given
//   ?tab=toReview        deals I can rate, deals to confirm
//   <ServiceReviewsPage service="driver" />
// API: /api/reviews/:service/... (main)

import { useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Box, Button, Chip, Stack, Tab, Tabs } from "@mui/material";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";

import axiosInstance from "../../api/axiosInstance";
import PageHeader from "../ui/PageHeader";
import { pagePaddingSx } from "../ui/PageContainer";
import ReviewsRanking from "./ReviewsRanking";
import MyReviewsPanel from "./MyReviewsPanel";
import ToReviewPanel from "./ToReviewPanel";
import { REVIEW_SERVICES, serviceText } from "./reviewServices";

const TABS = ["best", "mine", "toReview"];

export default function ServiceReviewsPage({ service }) {
    const { t, i18n } = useTranslation();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "best";
    const [summary, setSummary] = useState(null);
    const [pending, setPending] = useState(0);
    const signedIn = Boolean(useSelector((state) => state.auth?.user ?? state.loginForm?.user ?? null));
    const config = REVIEW_SERVICES[service];

    // How many deals wait for my rating or my confirmation (badge of the tab).
    useEffect(() => {
        if (!signedIn) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/reviews/${service}/to-review`)
            .then(({ data }) => !cancelled && setPending(data.deals.length + data.toConfirm.length))
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [service, signedIn]);

    return (
        <Box sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto", width: "100%", boxSizing: "border-box" }}>
            <PageHeader
                icon={<ReviewsOutlinedIcon />}
                title={serviceText(t, service, "title")}
                subtitle={serviceText(t, service, "subtitle")}
                action={
                    tab === "best" && summary?.totalReviews ? (
                        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
                            <Chip variant="outlined" label={t("reviewsRanking.siteAverage", "Average {{value}} / 5", { value: summary.averageRating.toLocaleString(i18n.language, { minimumFractionDigits: 1 }) })} />
                            <Chip variant="outlined" label={t("reviewsRanking.totalReviews", "{{count}} reviews", { count: summary.totalReviews })} />
                        </Stack>
                    ) : null
                }
            />
            <Tabs value={tab} onChange={(_, value) => setParams(value === "best" ? {} : { tab: value })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2 }}>
                <Tab value="best" label={serviceText(t, service, "best")} />
                <Tab value="mine" label={t("reviews.tabs.mine", "My reviews")} />
                <Tab
                    value="toReview"
                    label={
                        <Badge color="error" badgeContent={pending} invisible={!pending} sx={{ "& .MuiBadge-badge": { insetInlineEnd: -10 } }}>
                            {t("reviews.tabs.toReview", "To review")}
                        </Badge>
                    }
                />
            </Tabs>
            {tab === "best" ? (
                <ReviewsRanking
                    apiPath={`/reviews/${service}/ranking`}
                    linkOf={config.linkOf}
                    searchTitle={serviceText(t, service, "search")}
                    rankedLabel={(count) => serviceText(t, service, "ranked", { count })}
                    onSummary={setSummary}
                />
            ) : !signedIn ? (
                <Alert
                    severity="info"
                    action={
                        <Button color="inherit" size="small" component={RouterLink} to="/login">
                            {t("reviews.signIn", "Sign in")}
                        </Button>
                    }
                >
                    {t("reviews.signInMine", "Sign in to see your reviews and rate your deals.")}
                </Alert>
            ) : tab === "mine" ? (
                <MyReviewsPanel service={service} />
            ) : (
                <ToReviewPanel service={service} onCount={setPending} />
            )}
        </Box>
    );
}
