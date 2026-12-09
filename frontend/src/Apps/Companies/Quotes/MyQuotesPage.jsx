// src/Apps/Companies/Quotes/MyQuotesPage.jsx
// /services-companies/my-quotes — my quote requests (as a client).
// API: GET /api/company/quotes/mine

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Skeleton, Stack, Typography } from "@mui/material";
import RequestQuoteRoundedIcon from "@mui/icons-material/RequestQuoteRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import useCompanyLive from "../useCompanyLive";
import QuoteListItem from "../Components/QuoteListItem";

export default function MyQuotesPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [state, setState] = useState({ loading: true, requests: [], error: "" });

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/company/quotes/mine");
            setState({ loading: false, requests: data.requests || [], error: "" });
        } catch (requestError) {
            setState({ loading: false, requests: [], error: requestError.response?.data?.message || t("companyApp.quote.loadFailed", "Unable to load your requests.") });
        }
    }, [t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive(() => load(), { match: (payload) => ["offer:new", "offer:withdrawn", "quote:expired", "quote:cancelled", "quote:done", "offer:accepted"].includes(payload.type) });

    return (
        <Stack component="main" sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto" }} spacing={1.5}>
            <PageHeader
                icon={<RequestQuoteRoundedIcon />}
                title={t("companyApp.nav.myQuotes", "My quote requests")}
                subtitle={t("companyApp.quote.mineSubtitle", "The quotes you received, the company you chose and the work done.")}
                action={<Button variant="contained" color="secondary" onClick={() => navigate("/services-companies/quote")}>{t("companyApp.banner.quote", "Ask for quotes")}</Button>}
            />
            {state.error && <Alert severity="error">{state.error}</Alert>}
            {state.loading && Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={110} />)}
            {!state.loading && !state.requests.length && <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>{t("companyApp.quote.noneMine", "You have not asked for a quote yet.")}</Typography>}
            {state.requests.map((request) => (
                <QuoteListItem key={request.id} request={request} showOffers />
            ))}
        </Stack>
    );
}
