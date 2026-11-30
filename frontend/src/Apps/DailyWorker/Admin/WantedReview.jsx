// src/Apps/DailyWorker/Admin/WantedReview.jsx
//
// Admin › Daily worker › Wanted ads: every "I am looking for…" ad with its
// status and number of offers. Delete removes it with its offers and photos.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Typography } from "@mui/material";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterPanel, FilterSearch } from "../../../Components/ui/FilterKit";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import WantedCard from "../Materials/WantedCard";
import { materialGridSx, useMaterialOptions, wantedStatusLabel } from "../Materials/materialFormat";

const PERIODS = ["today", "week", "month", "year", "all"];
const STATUSES = ["", "open", "found", "closed"];

export default function WantedReview() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { options } = useMaterialOptions();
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
            .get("/workers/admin/wanted", { params: filters })
            .then(({ data: response }) => {
                if (cancelled) return;
                setData(response);
                setError("");
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.admin.wantedError", "Unable to load wanted ads.")))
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
            await axiosInstance.delete(`/workers/admin/wanted/${item.id}`);
            setData((current) => ({ ...current, items: current.items.filter((row) => row.id !== item.id) }));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("workersApp.admin.deleteError", "Unable to delete this profile."));
        }
    };

    const total = Object.values(data.counts || {}).reduce((sum, value) => sum + value, 0);

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<PersonSearchOutlinedIcon />} title={t("workersApp.admin.wantedTitle", "Wanted ads")} subtitle={t("workersApp.admin.wantedSubtitle", "What people look for in the material market. Remove inappropriate ads.")} />
            <FilterPanel title={t("workersApp.admin.filters", "Filters")}>
                <FilterChips
                    options={PERIODS.map((value) => ({ value, label: t(`workersApp.admin.periods.${value}`, value) }))}
                    value={filters.period}
                    onChange={(period) => period !== filters.period && change({ period })}
                />
                <FilterChips
                    options={STATUSES.map((value) => ({ value, label: value ? `${wantedStatusLabel(t, value)} (${data.counts?.[value] || 0})` : `${t("workersApp.filters.all", "All")} (${total})` }))}
                    value={filters.status}
                    onChange={(status) => status !== filters.status && change({ status })}
                />
                <FilterSearch value={search} onChange={setSearch} onSubmit={() => search.trim() !== filters.q && change({ q: search.trim() })} placeholder={t("workersApp.admin.materialsSearch", "Title, brand, city…")} />
            </FilterPanel>

            {error && <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>}
            <Box sx={{ mt: 2.5 }}>
                {loading ? (
                    <Stack sx={{ alignItems: "center", py: 8 }}>
                        <CircularProgress />
                    </Stack>
                ) : data.items.length === 0 ? (
                    <Typography sx={{ color: "text.secondary", py: 6, textAlign: "center" }}>{t("workersApp.admin.wantedEmpty", "No wanted ad here.")}</Typography>
                ) : (
                    <Box sx={materialGridSx}>
                        {data.items.map((item) => (
                            <WantedCard
                                key={item.id}
                                wanted={item}
                                options={options}
                                onClick={() => navigate(`/daily-worker/materials/wanted/${item.id}`)}
                                footer={
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", px: 2, py: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                                        <Typography variant="caption" sx={{ color: "text.secondary", minWidth: 0 }} noWrap>
                                            {item.posterEmail} · {t("workersApp.materials.wanted.offersCount", "{{count}} offer(s)", { count: item.offersCount })}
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
                <DialogTitle>{t("workersApp.admin.wantedDeleteTitle", "Delete this wanted ad?")}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{t("workersApp.admin.wantedDeleteText", "The ad, its offers and its photos are deleted.")}</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleting(null)}>{t("workersApp.mine.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" onClick={confirmDelete}>{t("workersApp.admin.delete", "Delete")}</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
