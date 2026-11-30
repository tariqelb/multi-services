// src/Apps/DailyWorker/Admin/MaterialsReview.jsx
//
// Admin › Daily worker › Material market: every listing with its status and
// number of requests. Delete removes it with its requests and photos.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Typography } from "@mui/material";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterPanel, FilterSearch } from "../../../Components/ui/FilterKit";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import MaterialCard from "../Materials/MaterialCard";
import { materialGridSx, statusLabel, useMaterialOptions } from "../Materials/materialFormat";

const PERIODS = ["today", "week", "month", "year", "all"];
const STATUSES = ["", "available", "reserved", "sold", "hidden"];

export default function MaterialsReview() {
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
            .get("/workers/admin/materials", { params: filters })
            .then(({ data: response }) => {
                if (cancelled) return;
                setData(response);
                setError("");
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.admin.materialsError", "Unable to load material listings.")))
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
            await axiosInstance.delete(`/workers/admin/materials/${item.id}`);
            setData((current) => ({ ...current, items: current.items.filter((row) => row.id !== item.id) }));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("workersApp.admin.deleteError", "Unable to delete this profile."));
        }
    };

    const total = Object.values(data.counts || {}).reduce((sum, value) => sum + value, 0);

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<HandymanOutlinedIcon />} title={t("workersApp.admin.materialsTitle", "Material market")} subtitle={t("workersApp.admin.materialsSubtitle", "Tools and materials for sale or rent. Remove inappropriate listings.")} />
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
                <FilterSearch value={search} onChange={setSearch} onSubmit={() => search.trim() !== filters.q && change({ q: search.trim() })} placeholder={t("workersApp.admin.materialsSearch", "Title, brand, city…")} />
            </FilterPanel>

            {error && <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>}
            <Box sx={{ mt: 2.5 }}>
                {loading ? (
                    <Stack sx={{ alignItems: "center", py: 8 }}>
                        <CircularProgress />
                    </Stack>
                ) : data.items.length === 0 ? (
                    <Typography sx={{ color: "text.secondary", py: 6, textAlign: "center" }}>{t("workersApp.admin.materialsEmpty", "No listing here.")}</Typography>
                ) : (
                    <Box sx={materialGridSx}>
                        {data.items.map((item) => (
                            <MaterialCard
                                key={item.id}
                                material={item}
                                options={options}
                                showStatus
                                onClick={() => navigate(`/daily-worker/materials/${item.id}`)}
                                footer={
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", px: 2, py: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                                        <Typography variant="caption" sx={{ color: "text.secondary", minWidth: 0 }} noWrap>
                                            {item.sellerEmail} · {t("workersApp.materials.owner.requestsCount", "{{count}} request(s)", { count: item.requestsCount })}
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
                <DialogTitle>{t("workersApp.admin.materialsDeleteTitle", "Delete this listing?")}</DialogTitle>
                <DialogContent>
                    <DialogContentText>{t("workersApp.admin.materialsDeleteText", "The listing, its requests and its photos are deleted.")}</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeleting(null)}>{t("workersApp.mine.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" onClick={confirmDelete}>{t("workersApp.admin.delete", "Delete")}</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
