// src/Apps/Transporter/Requests/MyTransportRequestsPage.jsx
// /transporter/my-requests — my transport requests: waiting for prices, in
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
import useTransporterLive from "../useTransporterLive";

const GROUPS = {
    open: (request) => request.status === "open",
    current: (request) => request.status === "accepted" && !["delivered", "cancelled"].includes(request.jobStatus),
    done: (request) => !(request.status === "open" || (request.status === "accepted" && !["delivered", "cancelled"].includes(request.jobStatus))),
};

export default function MyTransportRequestsPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [requests, setRequests] = useState(null);
    const [error, setError] = useState("");
    const [tab, setTab] = useState("open");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/transporter/requests/mine");
            setRequests(data.requests);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.myRequests.failed", "Unable to load your requests."));
            setRequests([]);
        }
    }, [t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useTransporterLive(() => load(), { pollMs: 60000 });

    const shown = (requests || []).filter(GROUPS[tab]);
    const count = (key) => (requests || []).filter(GROUPS[key]).length;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto" }}>
            <PageHeader
                icon={<AssignmentOutlinedIcon />}
                title={t("transporterApp.myRequests.title", "My transport requests")}
                subtitle={t("transporterApp.myRequests.subtitle", "Compare the prices, choose a transporter and follow your transport.")}
                action={<Button variant="contained" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/transporter/request")}>{t("transporterApp.myRequests.new", "New request")}</Button>}
            />
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" allowScrollButtonsMobile sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="open" label={`${t("transporterApp.myRequests.open", "Waiting for prices")} (${count("open")})`} />
                <Tab value="current" label={`${t("transporterApp.myRequests.current", "In progress")} (${count("current")})`} />
                <Tab value="done" label={`${t("transporterApp.myRequests.done", "Finished and closed")} (${count("done")})`} />
            </Tabs>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack spacing={1.5}>
                {!requests
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)
                    : shown.map((request) => <RequestListItem key={request.id} request={request} onClick={() => navigate(`/transporter/requests/${request.id}`)} />)}
            </Stack>
            {requests && !shown.length && (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 6, color: "text.secondary" }}>
                    <Typography>{t("transporterApp.myRequests.empty", "Nothing here.")}</Typography>
                    {tab === "open" && (
                        <Button variant="outlined" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/transporter/request")}>
                            {t("transporterApp.banner.request", "Post a transport request")}
                        </Button>
                    )}
                </Stack>
            )}
        </Box>
    );
}
