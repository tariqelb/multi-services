// src/Apps/DailyWorker/MyProfile/JobAlertsPanel.jsx
//
// "Job requests" settings of a worker: receive them or not, right away or
// once a day, in the app and/or by email.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, FormControlLabel, Paper, Stack, Switch, Typography } from "@mui/material";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { ChoiceChips } from "../../../Components/ui/FormKit";

export default function JobAlertsPanel({ value, onChange }) {
    const { t } = useTranslation();
    const [error, setError] = useState("");
    const alerts = { enabled: true, frequency: "instant", notification: true, email: true, ...value };

    const save = async (patch) => {
        const previous = alerts;
        onChange({ ...alerts, ...patch });
        setError("");
        try {
            const { data } = await axiosInstance.patch("/workers/me/job-alerts", patch);
            onChange(data.jobAlerts);
        } catch (requestError) {
            onChange(previous);
            setError(requestError.response?.data?.message || t("workersApp.mine.actionError", "Something went wrong. Try again."));
        }
    };

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5, md: 3 }, borderRadius: 4 }}>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                <NotificationsActiveOutlinedIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("workersApp.jobs.alerts.title", "Job requests")}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                {t("workersApp.jobs.alerts.subtitle", "Clients' requests for your trades, in your cities.")}
            </Typography>
            {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
            <FormControlLabel control={<Switch checked={alerts.enabled} onChange={(event) => save({ enabled: event.target.checked })} />} label={t("workersApp.jobs.alerts.enabled", "Receive job requests")} />
            {alerts.enabled && (
                <Stack spacing={1.25} sx={{ mt: 1 }}>
                    <ChoiceChips
                        size="small"
                        options={[
                            { value: "instant", label: t("workersApp.jobs.alerts.instant", "Right away") },
                            { value: "daily", label: t("workersApp.jobs.alerts.daily", "Once a day") },
                        ]}
                        value={alerts.frequency}
                        onChange={(frequency) => save({ frequency })}
                    />
                    <FormControlLabel control={<Switch size="small" checked={alerts.notification} onChange={(event) => save({ notification: event.target.checked })} />} label={t("workersApp.jobs.alerts.notification", "In-app notification")} />
                    <FormControlLabel control={<Switch size="small" checked={alerts.email} onChange={(event) => save({ email: event.target.checked })} />} label={t("workersApp.jobs.alerts.email", "Email")} />
                </Stack>
            )}
        </Paper>
    );
}
