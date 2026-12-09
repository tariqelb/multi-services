// src/Apps/Delivery/Admin/CourierAdminPage.jsx
//
// Admin › Courier › Couriers & requests (/admin/delivery-man/moderation):
//   - couriers: search, status (shown / hidden / blocked), open the page;
//   - requests: every delivery request, filter by status, cancel (abuse, spam).
// API: /api/courier/admin/couriers, /api/courier/admin/requests

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Avatar,
    Box,
    Button,
    Chip,
    MenuItem,
    Pagination,
    Paper,
    Stack,
    Tab,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tabs,
    TextField,
    Typography,
} from "@mui/material";
import { DeliveryRiderSvgIcon } from "../../../Components/ui/icons/DeliveryRiderIcon";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import getImageUrl from "../../../utils/getImageUrl";
import { cityName, formatDateTime, kg, langOf, money, serviceLabel, stepLabel, vehicleLabel } from "../courierFormat";

const STATUS_COLORS = { active: "success", hidden: "default", blocked: "error" };

function CouriersTab({ canWrite }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [status, setStatus] = useState("");
    const [q, setQ] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data: body } = await axiosInstance.get("/courier/admin/couriers", { params: { status, q: query, page } });
            setData(body);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const change = async (id, value) => {
        try {
            await axiosInstance.patch(`/courier/admin/couriers/${id}`, { status: value });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryAdmin.failed", "Unable to load."));
        }
    };

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                    size="small"
                    label={t("deliveryAdmin.search", "Search a name, a company, a city")}
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && (setPage(1), setQuery(q))}
                    sx={{ flex: 1 }}
                />
                <TextField select size="small" label={t("deliveryAdmin.status", "Status")} value={status} onChange={(event) => (setPage(1), setStatus(event.target.value))} sx={{ minWidth: 180 }}>
                    <MenuItem value="">{t("deliveryAdmin.all", "All")}</MenuItem>
                    <MenuItem value="active">{t("deliveryAdmin.statuses.active", "Shown")}</MenuItem>
                    <MenuItem value="hidden">{t("deliveryAdmin.statuses.hidden", "Hidden")}</MenuItem>
                    <MenuItem value="blocked">{t("deliveryAdmin.statuses.blocked", "Blocked")}</MenuItem>
                </TextField>
                <Button variant="contained" onClick={() => (setPage(1), setQuery(q))}>{t("deliveryAdmin.searchButton", "Search")}</Button>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t("deliveryAdmin.courier", "Delivery man")}</TableCell>
                            <TableCell>{t("deliveryAdmin.vehicle", "Vehicle")}</TableCell>
                            <TableCell>{t("deliveryAdmin.city", "City")}</TableCell>
                            <TableCell align="right">{t("deliveryAdmin.jobs", "Jobs")}</TableCell>
                            <TableCell>{t("deliveryAdmin.status", "Status")}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(data?.couriers || []).map((item) => (
                            <TableRow key={item.id} hover>
                                <TableCell>
                                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                                        <Avatar src={item.profileImage ? getImageUrl(item.profileImage) : undefined} sx={{ width: 34, height: 34 }}>{item.name.charAt(0)}</Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography component="a" href={`/delivery-man/${item.id}`} target="_blank" sx={{ fontWeight: 700, color: "primary.main", textDecoration: "none" }}>
                                                {item.companyName || item.name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                                                {[item.email, item.phone].filter(Boolean).join(" · ")}
                                                {item.accountStatus !== "active" ? ` · ${t("deliveryAdmin.accountSuspended", "account suspended")}` : ""}
                                            </Typography>
                                        </Box>
                                    </Stack>
                                </TableCell>
                                <TableCell>{vehicleLabel(t, item.vehicleType)} · {kg(t, item.capacityKg, lang)}</TableCell>
                                <TableCell>{cityName(item.baseCity, lang)}</TableCell>
                                <TableCell align="right">{item.completedJobs}</TableCell>
                                <TableCell>
                                    {canWrite ? (
                                        <TextField select size="small" value={item.status} onChange={(event) => change(item.id, event.target.value)} sx={{ minWidth: 130 }}>
                                            <MenuItem value="active">{t("deliveryAdmin.statuses.active", "Shown")}</MenuItem>
                                            <MenuItem value="hidden">{t("deliveryAdmin.statuses.hidden", "Hidden")}</MenuItem>
                                            <MenuItem value="blocked">{t("deliveryAdmin.statuses.blocked", "Blocked")}</MenuItem>
                                        </TextField>
                                    ) : (
                                        <Chip size="small" color={STATUS_COLORS[item.status]} label={t(`deliveryAdmin.statuses.${item.status}`, item.status)} />
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {data && !data.couriers.length && (
                            <TableRow>
                                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>{t("deliveryAdmin.none", "Nothing found.")}</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            {data?.pagination?.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
        </Stack>
    );
}

function RequestsTab({ canWrite }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [status, setStatus] = useState("");
    const [q, setQ] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data: body } = await axiosInstance.get("/courier/admin/requests", { params: { status, q: query, page } });
            setData(body);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const cancel = async (id) => {
        if (!window.confirm(t("deliveryAdmin.cancelConfirm", "Cancel this request?"))) return;
        try {
            await axiosInstance.post(`/courier/admin/requests/${id}/cancel`);
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryAdmin.failed", "Unable to load."));
        }
    };
    const statusText = (item) =>
        item.status === "accepted" ? stepLabel(t, item.jobStatus || "accepted") : t(`deliveryApp.status.${item.status}`, { open: "Waiting for prices", expired: "Closed (no price accepted)", cancelled: "Cancelled" }[item.status] || item.status);

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField size="small" label={t("deliveryAdmin.searchRequests", "City or description")} value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (setPage(1), setQuery(q))} sx={{ flex: 1 }} />
                <TextField select size="small" label={t("deliveryAdmin.status", "Status")} value={status} onChange={(event) => (setPage(1), setStatus(event.target.value))} sx={{ minWidth: 200 }}>
                    <MenuItem value="">{t("deliveryAdmin.all", "All")}</MenuItem>
                    <MenuItem value="open">{t("deliveryApp.status.open", "Waiting for prices")}</MenuItem>
                    <MenuItem value="accepted">{t("deliveryAdmin.withCourier", "With a delivery man")}</MenuItem>
                    <MenuItem value="delivered">{t("deliveryApp.steps.delivered", "Delivered")}</MenuItem>
                    <MenuItem value="expired">{t("deliveryApp.status.expired", "Closed (no price accepted)")}</MenuItem>
                    <MenuItem value="cancelled">{t("deliveryApp.status.cancelled", "Cancelled")}</MenuItem>
                </TextField>
                <Button variant="contained" onClick={() => (setPage(1), setQuery(q))}>{t("deliveryAdmin.searchButton", "Search")}</Button>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t("deliveryAdmin.request", "Request")}</TableCell>
                            <TableCell>{t("deliveryAdmin.client", "Client")}</TableCell>
                            <TableCell align="right">{t("deliveryAdmin.offers", "Prices")}</TableCell>
                            <TableCell>{t("deliveryAdmin.status", "Status")}</TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(data?.requests || []).map((item) => (
                            <TableRow key={item.id} hover>
                                <TableCell sx={{ maxWidth: 360 }}>
                                    <Typography sx={{ fontWeight: 700 }}>{cityName(item.pickupCity, lang)} → {cityName(item.destinationCity, lang)}</Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                                        {[serviceLabel(t, item.category), item.weightKg ? kg(t, item.weightKg, lang) : "", formatDateTime(item.createdAt, lang)].filter(Boolean).join(" · ")}
                                    </Typography>
                                    <Typography variant="caption" sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{item.description}</Typography>
                                </TableCell>
                                <TableCell>
                                    {item.client}
                                    {item.courier && <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>→ {item.courier}</Typography>}
                                </TableCell>
                                <TableCell align="right">
                                    {item.offers}
                                    <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>{t("deliveryAdmin.reached", "{{count}} reached", { count: item.reached })}</Typography>
                                </TableCell>
                                <TableCell>
                                    <Chip size="small" label={statusText(item)} />
                                    {item.price ? <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>{money(t, item.price, lang)}</Typography> : null}
                                </TableCell>
                                <TableCell align="right">
                                    {canWrite && (item.status === "open" || (item.status === "accepted" && item.jobStatus !== "delivered" && item.jobStatus !== "cancelled")) && (
                                        <Button size="small" color="error" onClick={() => cancel(item.id)}>{t("deliveryAdmin.cancel", "Cancel")}</Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {data && !data.requests.length && (
                            <TableRow>
                                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>{t("deliveryAdmin.none", "Nothing found.")}</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            {data?.pagination?.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
        </Stack>
    );
}

export default function CourierAdminPage() {
    const { t } = useTranslation();
    const access = useAdminAccess();
    const canWrite = access.can("courierModeration", "write");
    const [tab, setTab] = useState("couriers");
    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<DeliveryRiderSvgIcon />} title={t("deliveryAdmin.title", "Delivery men and requests")} subtitle={t("deliveryAdmin.subtitle", "Hide or block a delivery man, follow and cancel delivery requests.")} />
            <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="couriers" label={t("deliveryAdmin.tabs.couriers", "Delivery men")} />
                <Tab value="requests" label={t("deliveryAdmin.tabs.requests", "Delivery requests")} />
            </Tabs>
            {tab === "couriers" ? <CouriersTab canWrite={canWrite} /> : <RequestsTab canWrite={canWrite} />}
        </Box>
    );
}
