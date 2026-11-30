// src/Apps/DailyWorker/Admin/JobRequestsReview.jsx
//
// Admin › Daily worker › Job requests: every request with its status and
// number of interested workers. Delete removes it with its answers and files.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Typography } from "@mui/material";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterPanel, FilterSearch } from "../../../Components/ui/FilterKit";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import { useWorkerOptions } from "../workerOptions";
import JobCard from "../Jobs/JobCard";
import { jobGridSx } from "../Jobs/jobGrid";
import { statusLabel } from "../Jobs/jobFormat";

const PERIODS = ["today", "week", "month", "year", "all"];
const STATUSES = ["", "open", "filled", "completed", "cancelled", "expired"];

export default function JobRequestsReview() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options } = useWorkerOptions();
    const canDelete = useAdminAccess().can("workerPublications", "write");
    const [filters, setFilters] = useState({ period: "all", status: "", q: "" });
    const [search, setSearch] = useState("");
    const [data, setData] = useState({ items: [], counts: {} });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [deleting, setDeleting] = useState(null);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/workers/admin/jobs", { params: filters })
            .then(({ data: response }) => {
                if (cancelled) return;
                setData(response);
                setError("");
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.admin.jobsError", "Unable to load job requests.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
    }, [filters, t]);

    const change = (patch) => {
        setLoading(true);
        setFilters((current) => ({ ...current, ...patch }));
    };

    const confirmDelete = async () => {
        const item = deleting;
        setDeleting(null);
        try {
            await axiosInstance.delete(`/workers/admin/jobs/${item.id}`);
            setData((current) => ({ ...current, items: current.items.filter((row) => row.id !== item.id) }));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("workersApp.admin.deleteError", "Unable to delete this profile."));
        }
    };

    const total = Object.values(data.counts || {}).reduce((sum, value) => sum + value, 0);

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<CampaignOutlinedIcon />} title={t("workersApp.admin.jobsTitle", "Job requests")} subtitle={t("workersApp.admin.jobsSubtitle", "What clients ask daily workers. Remove inappropriate requests.")} />
            <FilterPanel title={t("workersApp.admin.filters", "Filters")}>
                <FilterChips
                    options={PERIODS.map((value) => ({ value, label: t(`workersApp.admin.periods.${value}`, value) }))}
                    value={filters.period}
                    onChange={(period) => period !== filters.period && change({ period })}
                />
                <FilterChips
                    options={STATUSES.map((value) => ({ value, label: value ? `${statusLabel(t, value)} (${data.counts?.[value] || 0})` : `${t("workersApp.filters.all", "All")} (${total})` }))}
                    value={filters.status}
                    onChange={(status) => status !== filters.status && change({ status })}
                />
                <FilterSearch value={search} onChange={setSearch} onSubmit={() => search.trim() !== filters.q && change({ q: search.trim() })} placeholder={t("workersApp.admin.jobsSearch", "Title, city, trade…")} />
            </FilterPanel>

            {error && <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>}
            <Box sx={{ mt: 2.5 }}>
                {loading ? (
                    <Stack sx={{ alignItems: "center", py: 8 }}>
                        <CircularProgress />
                    </Stack>
                ) : data.items.length === 0 ? (
                    <Typography sx={{ color: "text.secondary", py: 6, textAlign: "center" }}>{t("workersApp.admin.jobsEmpty", "No job request here.")}</Typography>
                ) : (
                    <Box sx={jobGridSx}>
                        {data.items.map((item) => (
                            <JobCard
                                key={item.id}
                                job={item}
                                options={options}
                                onClick={() => navigate(`/daily-worker/jobs/${item.id}`)}
                                footer={
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }} onClick={(event) => event.stopPropagation()}>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>
                                            {item.clientEmail} · {t("workersApp.jobs.card.interested", "{{count}} interested workers", { count: item.interested })}
                                        </Typography>
                                        {canDelete && (
                                            <Chip
                                                size="small"
                                                color="error"
                                                variant="outlined"
                                                icon={<DeleteOutlineRoundedIcon />}
                                                label={t("workersApp.admin.delete", "Delete")}
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    setDeleting(item);
                                                }}
                                            />
                                        )}
                                    </Stack>
                                }
                            />
                        ))}
                    </Box>
                )}
            </Box>

            <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)}>
                <DialogTitle>{t("workersApp.admin.jobsDeleteTitle", "Delete this job request?")}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{t("workersApp.admin.jobsDeleteText", "The request, the workers' answers and its files are deleted.")}</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleting(null)}>{t("workersApp.mine.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" onClick={confirmDelete}>{t("workersApp.admin.delete", "Delete")}</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
