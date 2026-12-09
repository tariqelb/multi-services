// src/Apps/Companies/Quotes/QuoteBoardPage.jsx
// /services-companies/board — quote requests for my company: to answer
// (category and cities, or sent to us), my quotes waiting, won.
// API: GET /api/company/quotes/board?tab=open|sent|won

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Paper, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import useCompanyLive from "../useCompanyLive";
import QuoteListItem from "../Components/QuoteListItem";
import { categoryLabel, cityName, langOf } from "../companyFormat";

const TABS = ["open", "sent", "won"];

export default function QuoteBoardPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "open";
    const [state, setState] = useState({ loading: true, company: undefined, requests: [], error: "" });

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/company/quotes/board", { params: { tab } });
            setState({ loading: false, company: data.company, requests: data.requests || [], error: "" });
        } catch (requestError) {
            setState({ loading: false, company: null, requests: [], error: requestError.response?.data?.message || t("companyApp.board.loadFailed", "Unable to load the requests.") });
        }
    }, [tab, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive(() => load(), { match: (payload) => ["quote:new", "offer:accepted", "offer:declined", "quote:cancelled", "quote:done"].includes(payload.type), pollMs: 120000 });

    if (!state.loading && state.company === null) {
        return (
            <Stack component="main" sx={{ ...pagePaddingSx, maxWidth: 800, mx: "auto", textAlign: "center", py: 6 }} spacing={2}>
                <Typography variant="h6">{t("companyApp.board.noCompany", "Publish your company page to receive quote requests.")}</Typography>
                <Button variant="contained" color="secondary" onClick={() => navigate("/services-companies/publish")}>{t("companyApp.banner.publish", "Publish my company")}</Button>
            </Stack>
        );
    }
    return (
        <Stack component="main" sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto" }} spacing={1.5}>
            <PageHeader
                icon={<CampaignRoundedIcon />}
                title={t("companyApp.nav.board", "Quote requests for me")}
                subtitle={state.company ? t("companyApp.board.subtitle", "{{category}} requests in {{city}} and your cities, and the ones sent to you.", { category: categoryLabel(t, state.company.category), city: cityName(state.company.baseCity, lang) }) : ""}
            />
            {state.company?.status === "hidden" && <Alert severity="warning">{t("companyApp.board.hidden", "Your page is hidden: show it again to receive new requests.")}</Alert>}
            <Paper variant="outlined" sx={{ borderRadius: "14px" }}>
                <Tabs value={tab} onChange={(_, value) => setParams(value === "open" ? {} : { tab: value }, { replace: true })} textColor="secondary" indicatorColor="secondary" variant="fullWidth">
                    <Tab value="open" label={t("companyApp.board.tabs.open", "To answer")} />
                    <Tab value="sent" label={t("companyApp.board.tabs.sent", "My quotes waiting")} />
                    <Tab value="won" label={t("companyApp.board.tabs.won", "Won")} />
                </Tabs>
            </Paper>
            {state.error && <Alert severity="error">{state.error}</Alert>}
            {state.loading && Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={110} />)}
            {!state.loading && !state.requests.length && (
                <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>
                    {tab === "open" ? t("companyApp.board.emptyOpen", "No open request for you right now. You get a notification for each new one.") : t("companyApp.board.empty", "Nothing here yet.")}
                </Typography>
            )}
            {state.requests.map((request) => (
                <QuoteListItem key={request.id} request={request} />
            ))}
        </Stack>
    );
}
