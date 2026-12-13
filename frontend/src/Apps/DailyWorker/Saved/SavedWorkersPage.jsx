// src/Apps/DailyWorker/Saved/SavedWorkersPage.jsx
// /daily-worker/saved — sidebar "Saved profiles": the workers I saved for
// later with the bookmark, newest saved first. Removing the bookmark takes
// the worker off the list. API: GET /api/workers/saved

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Skeleton, Stack, Typography } from "@mui/material";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import WorkerOfferCard from "../List/WorkerOfferCard";
import { useWorkerOptions } from "../workerOptions";
import { loadSavedWorkerIds } from "./savedWorkersStore";

const GRID = { display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } };

export default function SavedWorkersPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options } = useWorkerOptions();
    const [workers, setWorkers] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/workers/saved");
            setWorkers(data.workers || []);
            loadSavedWorkerIds({ force: true });
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("workersApp.saved.loadFailed", "Unable to load your saved profiles."));
            setWorkers([]);
        }
    }, [t]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const removed = (workerId) => (saved) => {
        if (!saved) setWorkers((current) => (current || []).filter((worker) => worker.id !== workerId));
    };

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1240, mx: "auto" }}>
            <PageHeader
                icon={<BookmarksOutlinedIcon />}
                title={t("workersApp.saved.title", "Saved profiles")}
                subtitle={t("workersApp.saved.subtitle", "The workers you saved for later. Call them when you need them.")}
                action={workers?.length ? <Chip color="success" variant="outlined" sx={{ fontWeight: 700 }} label={t("workersApp.saved.count", "{{count}} profiles", { count: workers.length })} /> : null}
            />

            <Box sx={{ mt: 2.5 }}>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                {!workers ? (
                    <Box sx={GRID}>
                        {Array.from({ length: 3 }, (_, index) => (
                            <Skeleton key={index} variant="rounded" height={320} sx={{ borderRadius: 4 }} />
                        ))}
                    </Box>
                ) : !workers.length ? (
                    <Stack spacing={1.25} sx={{ alignItems: "center", textAlign: "center", py: 6, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3 }}>
                        <BookmarkBorderRoundedIcon sx={{ fontSize: 48, color: "#0D9488" }} />
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>
                            {t("workersApp.saved.emptyTitle", "No saved profile yet")}
                        </Typography>
                        <Typography sx={{ color: "text.secondary", maxWidth: 480 }}>
                            {t("workersApp.saved.emptyText", "Tap the bookmark on a worker's card or page to keep him here: a plumber, an electrician or a painter you want to call again.")}
                        </Typography>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                            <Button variant="contained" startIcon={<SearchRoundedIcon />} onClick={() => navigate("/daily-worker")}>
                                {t("workersApp.sidebar.browse", "Find a worker")}
                            </Button>
                            <Button variant="outlined" startIcon={<MapOutlinedIcon />} onClick={() => navigate("/daily-worker/map")}>
                                {t("workersApp.sidebar.map", "Find on map")}
                            </Button>
                        </Stack>
                    </Stack>
                ) : (
                    <Box sx={GRID}>
                        {workers.map((worker) => (
                            <WorkerOfferCard
                                key={worker.id}
                                worker={worker}
                                options={options}
                                onClick={() => navigate(`/daily-worker/${worker.id}`)}
                                onSavedChange={removed(worker.id)}
                            />
                        ))}
                    </Box>
                )}
            </Box>
        </Box>
    );
}
