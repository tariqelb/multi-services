// src/Apps/DailyWorker/Jobs/MyJobRequests.jsx
//
// /daily-worker/jobs/mine — the requests I posted (client), newest first,
// with how many workers are interested.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, CircularProgress, Stack, Typography } from "@mui/material";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips } from "../../../Components/ui/FilterKit";
import { useWorkerOptions } from "../workerOptions";
import JobCard from "./JobCard";
import { statusLabel } from "./jobFormat";
import { jobGridSx } from "./jobGrid";

const FILTERS = ["all", "open", "filled", "completed", "closed"];
const CLOSED = ["cancelled", "expired"];

// embedded: inside "My publications" (no page header, no padding).
export default function MyJobRequests({ embedded = false } = {}) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options } = useWorkerOptions();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("all");

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/workers/jobs/mine")
            .then(({ data }) => !cancelled && setRequests(data.requests || []))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.jobs.mine.error", "Unable to load your requests.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const shown = requests.filter((job) => filter === "all" || (filter === "closed" ? CLOSED.includes(job.status) : job.status === filter));

    return (
        <Box sx={embedded ? undefined : pagePaddingSx}>
            {!embedded && (
                <PageHeader
                    icon={<AssignmentOutlinedIcon />}
                    title={t("workersApp.jobs.mine.title", "My job requests")}
                    subtitle={t("workersApp.jobs.mine.subtitle", "Follow the answers of the workers, choose one, and close the request when the job is done.")}
                    action={
                        <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/jobs/new")}>
                            {t("workersApp.jobs.mine.new", "Post a job")}
                        </Button>
                    }
                />
            )}

            <Box sx={{ mb: 2.5 }}>
                <FilterChips
                    options={FILTERS.map((value) => ({
                        value,
                        label: value === "all" ? t("workersApp.filters.all", "All") : value === "closed" ? t("workersApp.jobs.mine.closed", "Cancelled / expired") : statusLabel(t, value),
                    }))}
                    value={filter}
                    onChange={setFilter}
                />
            </Box>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {loading ? (
                <Stack sx={{ alignItems: "center", py: 8 }}>
                    <CircularProgress />
                </Stack>
            ) : shown.length === 0 ? (
                <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 8 }}>
                    <AssignmentOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                    <Typography variant="h6">{t("workersApp.jobs.mine.empty", "No job request here")}</Typography>
                    <Typography sx={{ color: "text.secondary", maxWidth: 480 }}>
                        {t("workersApp.jobs.mine.emptyText", "Describe what you need: plumbers, electricians, cleaners… of your city get it and send you their price.")}
                    </Typography>
                    <Button variant="contained" onClick={() => navigate("/daily-worker/jobs/new")}>{t("workersApp.jobs.mine.new", "Post a job")}</Button>
                </Stack>
            ) : (
                <Box sx={jobGridSx}>
                    {shown.map((job) => (
                        <JobCard key={job.id} job={job} options={options} onClick={() => navigate(`/daily-worker/jobs/${job.id}`)} />
                    ))}
                </Box>
            )}
        </Box>
    );
}
