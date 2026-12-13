// src/Apps/Transporter/Requests/TransportBoardPage.jsx
//
// /transporter/board — "Requests for me": the open requests that match my
// city, vehicle and services (live, with a ring tone), with my alert settings.
// /transporter/jobs (jobs) — my jobs: in progress, then history.

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, FormControlLabel, Paper, Skeleton, Stack, Switch, Tab, Tabs, Typography } from "@mui/material";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import WorkHistoryOutlinedIcon from "@mui/icons-material/WorkHistoryOutlined";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import RequestListItem from "../Components/RequestListItem";
import TransporterAlertsSummary from "../Components/TransporterAlertsSummary";
import useTransporterLive from "../useTransporterLive";
import { cityName, kg, langOf } from "../transporterFormat";

const KINDS = ["all", "city", "intercity", "direct"];

export default function TransportBoardPage({ jobs = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = jobs ? (params.get("tab") === "history" ? "history" : "current") : "board";
    const [board, setBoard] = useState(null);
    const [list, setList] = useState(null);
    const [error, setError] = useState("");
    const [kind, setKind] = useState("all");
    const [notice, setNotice] = useState("");
    const lastCount = useRef(null);

    const load = useCallback(async () => {
        try {
            setError("");
            if (jobs) {
                const { data } = await axiosInstance.get("/transporter/jobs", { params: { tab } });
                setList(data.jobs);
            } else {
                const { data } = await axiosInstance.get("/transporter/requests/board");
                setBoard(data);
                const count = data.requests.length;
                if (lastCount.current !== null && count > lastCount.current) setNotice(t("transporterApp.board.newOne", "New request!"));
                lastCount.current = count;
            }
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.board.failed", "Unable to load the requests."));
        }
    }, [jobs, tab, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useTransporterLive(() => load(), { pollMs: 30000 });

    const setAvailable = async (value) => {
        try {
            await axiosInstance.patch("/transporter/me/available", { available: value });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.me.actionFailed", "Something went wrong, try again."));
        }
    };

    if (!jobs && board && !board.profile) {
        return (
            <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 900, mx: "auto" }}>
                <PageHeader icon={<CampaignRoundedIcon />} title={t("transporterApp.board.title", "Requests for me")} subtitle={t("transporterApp.board.subtitle", "Clients who need a vehicle like yours. Send your price; the client chooses.")} />
                <Paper variant="outlined" sx={{ p: 3, mt: 2.5, borderRadius: "16px", textAlign: "center" }}>
                    <Typography sx={{ fontWeight: 800 }}>{t("transporterApp.board.noProfile", "Publish your vehicle first to receive transport requests.")}</Typography>
                    <Button variant="contained" startIcon={<AddBusinessRoundedIcon />} sx={{ mt: 2 }} onClick={() => navigate("/transporter/publish")}>
                        {t("transporterApp.me.publish", "Publish my vehicle")}
                    </Button>
                </Paper>
            </Box>
        );
    }

    const requests = (board?.requests || []).filter((request) => (kind === "all" ? true : kind === "direct" ? request.direct : request.kind === kind));
    const items = jobs ? list : board ? requests : null;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto" }}>
            <PageHeader
                icon={jobs ? <WorkHistoryOutlinedIcon /> : <CampaignRoundedIcon />}
                title={jobs ? t("transporterApp.jobs.title", "My jobs") : t("transporterApp.board.title", "Requests for me")}
                subtitle={jobs ? t("transporterApp.jobs.subtitle", "The transports you do: update each step so the client follows.") : t("transporterApp.board.subtitle", "Clients who need a vehicle like yours. Send your price; the client chooses.")}
            />
            {error && <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>}
            {notice && <Alert severity="success" onClose={() => setNotice("")} sx={{ my: 2 }}>{notice}</Alert>}

            {jobs ? (
                <Tabs value={tab} onChange={(_, value) => setParams(value === "history" ? { tab: "history" } : {})} sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                    <Tab value="current" label={t("transporterApp.jobs.current", "In progress")} />
                    <Tab value="history" label={t("transporterApp.jobs.history", "History")} />
                </Tabs>
            ) : (
                board?.profile && (
                    <Stack spacing={2} sx={{ my: 2.5 }}>
                        <Paper variant="outlined" sx={{ p: 2, borderRadius: "16px", bgcolor: board.profile.available ? "tint.F0FDF4" : "background.paper", borderColor: board.profile.available ? "#86EFAC" : "divider" }}>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                                <Box>
                                    <Typography sx={{ fontWeight: 800 }}>
                                        {board.profile.available ? t("transporterApp.board.availableTitle", "You are available") : t("transporterApp.board.notAvailableTitle", "You are not marked as available")}
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("transporterApp.board.matching", "Requests from {{city}} for up to {{weight}}.", { city: cityName(board.profile.baseCity, lang), weight: kg(t, board.profile.capacityKg, lang) })}
                                    </Typography>
                                </Box>
                                <FormControlLabel
                                    disabled={board.profile.status !== "active"}
                                    control={<Switch color="success" checked={board.profile.available} onChange={(event) => setAvailable(event.target.checked)} />}
                                    label={<Typography sx={{ fontWeight: 700 }}>{t("transporterApp.availableNow", "Available now")}</Typography>}
                                />
                            </Stack>
                            {board.profile.status !== "active" && <Alert severity="warning" sx={{ mt: 1.5 }}>{t("transporterApp.board.hidden", "Your profile is hidden or blocked: you do not receive requests.")}</Alert>}
                        </Paper>
                        <TransporterAlertsSummary alerts={board.profile.alerts} />
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {KINDS.map((value) => (
                                <Chip
                                    key={value}
                                    clickable
                                    color={kind === value ? "primary" : "default"}
                                    variant={kind === value ? "filled" : "outlined"}
                                    label={t(`transporterApp.board.kinds.${value}`, { all: "All", city: "Inside the city", intercity: "City to city", direct: "Asked to me" }[value])}
                                    onClick={() => setKind(value)}
                                />
                            ))}
                        </Stack>
                    </Stack>
                )
            )}

            <Stack spacing={1.5}>
                {!items
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)
                    : items.map((request) => <RequestListItem key={request.id} request={request} onClick={() => navigate(`/transporter/requests/${request.id}`)} />)}
            </Stack>
            {items && !items.length && (
                <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>
                    {jobs ? t("transporterApp.jobs.empty", "No job here yet.") : t("transporterApp.board.empty", "No request for you right now. Keep your alerts on: you will hear the next one.")}
                </Typography>
            )}
        </Box>
    );
}
