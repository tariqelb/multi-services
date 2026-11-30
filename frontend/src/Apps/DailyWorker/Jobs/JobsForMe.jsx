// src/Apps/DailyWorker/Jobs/JobsForMe.jsx
//
// /daily-worker/jobs/for-me — open job requests that match my worker profile
// (my trades and cities). Requests I answered "not for me" are hidden.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, FormControlLabel, Stack, Switch, Typography } from "@mui/material";
import WorkHistoryOutlinedIcon from "@mui/icons-material/WorkHistoryOutlined";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useWorkerOptions } from "../workerOptions";
import JobCard from "./JobCard";
import { jobGridSx } from "./jobGrid";

export default function JobsForMe() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options } = useWorkerOptions();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [showDeclined, setShowDeclined] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/workers/jobs/for-me", { params: showDeclined ? { declined: "true" } : {} })
            .then(({ data: response }) => !cancelled && setData(response))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.jobs.forMe.error", "Unable to load job requests.")));
        return () => {
            cancelled = true;
        };
    }, [showDeclined, t]);

    const header = (
        <PageHeader
            icon={<WorkHistoryOutlinedIcon />}
            title={t("workersApp.jobs.forMe.title", "Jobs for me")}
            subtitle={t("workersApp.jobs.forMe.subtitle", "Open requests of clients for your trades, in your cities.")}
        />
    );

    if (!data && !error) {
        return (
            <Box sx={pagePaddingSx}>
                {header}
                <Stack sx={{ alignItems: "center", py: 8 }}>
                    <CircularProgress />
                </Stack>
            </Box>
        );
    }

    if (data && !data.hasProfile) {
        return (
            <Box sx={pagePaddingSx}>
                {header}
                <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 8 }}>
                    <EngineeringOutlinedIcon sx={{ fontSize: 56, color: "primary.main" }} />
                    <Typography variant="h6">{t("workersApp.jobs.forMe.noProfile", "Publish your worker profile to receive jobs")}</Typography>
                    <Typography sx={{ color: "text.secondary", maxWidth: 480 }}>
                        {t("workersApp.jobs.forMe.noProfileText", "Clients' requests are sent to workers whose trades and cities match.")}
                    </Typography>
                    <Button variant="contained" onClick={() => navigate("/daily-worker/publish")}>{t("workersApp.fab.label", "Publish my profile")}</Button>
                </Stack>
            </Box>
        );
    }

    const requests = data?.requests || [];
    return (
        <Box sx={pagePaddingSx}>
            {header}
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {data && !data.profileActive && <Alert severity="warning" sx={{ mb: 2 }}>{t("workersApp.jobs.forMe.hidden", "Your profile is hidden: you cannot answer until you put it online.")}</Alert>}
            {data?.jobAlerts?.enabled === false && (
                <Alert severity="info" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => navigate("/daily-worker/me")}>{t("workersApp.form.openSettings", "Settings")}</Button>}>
                    {t("workersApp.jobs.forMe.alertsOff", "Job alerts are off: you are not notified of new requests.")}
                </Alert>
            )}
            <FormControlLabel control={<Switch checked={showDeclined} onChange={(event) => setShowDeclined(event.target.checked)} />} label={t("workersApp.jobs.forMe.showDeclined", "Show the ones I declined")} sx={{ mb: 2 }} />
            {requests.length === 0 ? (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                    <WorkHistoryOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                    <Typography variant="h6" sx={{ color: "text.primary" }}>{t("workersApp.jobs.forMe.empty", "No open request for you right now")}</Typography>
                    <Typography>{t("workersApp.jobs.forMe.emptyText", "You are notified as soon as a client posts a job for your trades and cities.")}</Typography>
                </Stack>
            ) : (
                <Box sx={jobGridSx}>
                    {requests.map((job) => (
                        <JobCard
                            key={job.id}
                            job={job}
                            options={options}
                            onClick={() => navigate(`/daily-worker/jobs/${job.id}`)}
                            footer={
                                job.myResponse && (
                                    <Chip
                                        size="small"
                                        sx={{ alignSelf: "flex-start", fontWeight: 700 }}
                                        color={job.myResponse.status === "chosen" ? "success" : job.myResponse.decision === "interested" ? "primary" : "default"}
                                        label={
                                            job.myResponse.status === "chosen"
                                                ? t("workersApp.jobs.response.chosen", "You were chosen")
                                                : job.myResponse.decision === "interested"
                                                  ? t("workersApp.jobs.response.sent", "Answer sent")
                                                  : t("workersApp.jobs.response.declined", "Declined")
                                        }
                                    />
                                )
                            }
                        />
                    ))}
                </Box>
            )}
        </Box>
    );
}
