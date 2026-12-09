// src/Apps/Delivery/Requests/MyDeliveryRequestsPage.jsx
// /delivery-man/my-requests — my delivery requests: waiting for prices, in
// progress, finished or closed. Live: new prices and job steps refresh it.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import RequestListItem from "../Components/RequestListItem";
import useCourierLive from "../useCourierLive";

const GROUPS = {
    open: (request) => request.status === "open",
    current: (request) => request.status === "accepted" && !["delivered", "cancelled"].includes(request.jobStatus),
    done: (request) => !(request.status === "open" || (request.status === "accepted" && !["delivered", "cancelled"].includes(request.jobStatus))),
};

export default function MyDeliveryRequestsPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [requests, setRequests] = useState(null);
    const [error, setError] = useState("");
    const [tab, setTab] = useState("open");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/courier/requests/mine");
            setRequests(data.requests);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryApp.myRequests.failed", "Unable to load your requests."));
            setRequests([]);
        }
    }, [t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCourierLive(() => load(), { pollMs: 60000 });

    const shown = (requests || []).filter(GROUPS[tab]);
    const count = (key) => (requests || []).filter(GROUPS[key]).length;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto" }}>
            <PageHeader
                icon={<AssignmentOutlinedIcon />}
                title={t("deliveryApp.myRequests.title", "My delivery requests")}
                subtitle={t("deliveryApp.myRequests.subtitle", "Compare the prices, choose a delivery man and follow your delivery.")}
                action={<Button variant="contained" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/delivery-man/request")}>{t("deliveryApp.myRequests.new", "New request")}</Button>}
            />
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" allowScrollButtonsMobile sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="open" label={`${t("deliveryApp.myRequests.open", "Waiting for prices")} (${count("open")})`} />
                <Tab value="current" label={`${t("deliveryApp.myRequests.current", "In progress")} (${count("current")})`} />
                <Tab value="done" label={`${t("deliveryApp.myRequests.done", "Finished and closed")} (${count("done")})`} />
            </Tabs>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack spacing={1.5}>
                {!requests
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)
                    : shown.map((request) => <RequestListItem key={request.id} request={request} onClick={() => navigate(`/delivery-man/requests/${request.id}`)} />)}
            </Stack>
            {requests && !shown.length && (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 6, color: "text.secondary" }}>
                    <Typography>{t("deliveryApp.myRequests.empty", "Nothing here.")}</Typography>
                    {tab === "open" && (
                        <Button variant="outlined" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/delivery-man/request")}>
                            {t("deliveryApp.banner.request", "Post a delivery request")}
                        </Button>
                    )}
                </Stack>
            )}
        </Box>
    );
}
