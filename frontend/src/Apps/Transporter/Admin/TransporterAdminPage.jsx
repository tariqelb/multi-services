// src/Apps/Transporter/Admin/TransporterAdminPage.jsx
//
// Admin › Transporter › Transporters & requests (/admin/transporter/moderation):
//   - transporters: search, status (shown / hidden / blocked), open the page;
//   - requests: every transport request, filter by status, cancel (abuse, spam);
//   - return trips: every trip with free space, its bookings, hide / show.
// API: /api/transporter/admin/transporters, /api/transporter/admin/requests, /api/transporter/admin/trips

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
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import getImageUrl from "../../../utils/getImageUrl";
import { cityName, formatDateTime, kg, langOf, money, serviceLabel, spaceLabel, stepLabel, tripPriceText, tripStatusLabel, vehicleLabel } from "../transporterFormat";

const STATUS_COLORS = { active: "success", hidden: "default", blocked: "error" };

function TransportersTab({ canWrite }) {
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
            const { data: body } = await axiosInstance.get("/transporter/admin/transporters", { params: { status, q: query, page } });
            setData(body);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const change = async (id, value) => {
        try {
            await axiosInstance.patch(`/transporter/admin/transporters/${id}`, { status: value });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterAdmin.failed", "Unable to load."));
        }
    };

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField
                    size="small"
                    label={t("transporterAdmin.search", "Search a name, a company, a city")}
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    onKeyDown={(event) => event.key === "Enter" && (setPage(1), setQuery(q))}
                    sx={{ flex: 1 }}
                />
                <TextField select size="small" label={t("transporterAdmin.status", "Status")} value={status} onChange={(event) => (setPage(1), setStatus(event.target.value))} sx={{ minWidth: 180 }}>
                    <MenuItem value="">{t("transporterAdmin.all", "All")}</MenuItem>
                    <MenuItem value="active">{t("transporterAdmin.statuses.active", "Shown")}</MenuItem>
                    <MenuItem value="hidden">{t("transporterAdmin.statuses.hidden", "Hidden")}</MenuItem>
                    <MenuItem value="blocked">{t("transporterAdmin.statuses.blocked", "Blocked")}</MenuItem>
                </TextField>
                <Button variant="contained" onClick={() => (setPage(1), setQuery(q))}>{t("transporterAdmin.searchButton", "Search")}</Button>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t("transporterAdmin.transporter", "Transporter")}</TableCell>
                            <TableCell>{t("transporterAdmin.vehicle", "Vehicle")}</TableCell>
                            <TableCell>{t("transporterAdmin.city", "City")}</TableCell>
                            <TableCell align="right">{t("transporterAdmin.jobs", "Jobs")}</TableCell>
                            <TableCell>{t("transporterAdmin.status", "Status")}</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(data?.transporters || []).map((item) => (
                            <TableRow key={item.id} hover>
                                <TableCell>
                                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                                        <Avatar src={item.profileImage ? getImageUrl(item.profileImage) : undefined} sx={{ width: 34, height: 34 }}>{item.name.charAt(0)}</Avatar>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography component="a" href={`/transporter/${item.id}`} target="_blank" sx={{ fontWeight: 700, color: "primary.main", textDecoration: "none" }}>
                                                {item.companyName || item.name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                                                {[item.email, item.phone].filter(Boolean).join(" · ")}
                                                {item.accountStatus !== "active" ? ` · ${t("transporterAdmin.accountSuspended", "account suspended")}` : ""}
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
                                            <MenuItem value="active">{t("transporterAdmin.statuses.active", "Shown")}</MenuItem>
                                            <MenuItem value="hidden">{t("transporterAdmin.statuses.hidden", "Hidden")}</MenuItem>
                                            <MenuItem value="blocked">{t("transporterAdmin.statuses.blocked", "Blocked")}</MenuItem>
                                        </TextField>
                                    ) : (
                                        <Chip size="small" color={STATUS_COLORS[item.status]} label={t(`transporterAdmin.statuses.${item.status}`, item.status)} />
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {data && !data.transporters.length && (
                            <TableRow>
                                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>{t("transporterAdmin.none", "Nothing found.")}</TableCell>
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
            const { data: body } = await axiosInstance.get("/transporter/admin/requests", { params: { status, q: query, page } });
            setData(body);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const cancel = async (id) => {
        if (!window.confirm(t("transporterAdmin.cancelConfirm", "Cancel this request?"))) return;
        try {
            await axiosInstance.post(`/transporter/admin/requests/${id}/cancel`);
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterAdmin.failed", "Unable to load."));
        }
    };
    const statusText = (item) =>
        item.status === "accepted" ? stepLabel(t, item.jobStatus || "accepted") : t(`transporterApp.status.${item.status}`, { open: "Waiting for prices", expired: "Closed (no price accepted)", cancelled: "Cancelled" }[item.status] || item.status);

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField size="small" label={t("transporterAdmin.searchRequests", "City or description")} value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (setPage(1), setQuery(q))} sx={{ flex: 1 }} />
                <TextField select size="small" label={t("transporterAdmin.status", "Status")} value={status} onChange={(event) => (setPage(1), setStatus(event.target.value))} sx={{ minWidth: 200 }}>
                    <MenuItem value="">{t("transporterAdmin.all", "All")}</MenuItem>
                    <MenuItem value="open">{t("transporterApp.status.open", "Waiting for prices")}</MenuItem>
                    <MenuItem value="accepted">{t("transporterAdmin.withTransporter", "With a transporter")}</MenuItem>
                    <MenuItem value="delivered">{t("transporterApp.steps.delivered", "Delivered")}</MenuItem>
                    <MenuItem value="expired">{t("transporterApp.status.expired", "Closed (no price accepted)")}</MenuItem>
                    <MenuItem value="cancelled">{t("transporterApp.status.cancelled", "Cancelled")}</MenuItem>
                </TextField>
                <Button variant="contained" onClick={() => (setPage(1), setQuery(q))}>{t("transporterAdmin.searchButton", "Search")}</Button>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t("transporterAdmin.request", "Request")}</TableCell>
                            <TableCell>{t("transporterAdmin.client", "Client")}</TableCell>
                            <TableCell align="right">{t("transporterAdmin.offers", "Prices")}</TableCell>
                            <TableCell>{t("transporterAdmin.status", "Status")}</TableCell>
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
                                    {item.transporter && <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>→ {item.transporter}</Typography>}
                                </TableCell>
                                <TableCell align="right">
                                    {item.offers}
                                    <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>{t("transporterAdmin.reached", "{{count}} reached", { count: item.reached })}</Typography>
                                </TableCell>
                                <TableCell>
                                    <Chip size="small" label={statusText(item)} />
                                    {item.price ? <Typography variant="caption" sx={{ display: "block", mt: 0.5 }}>{money(t, item.price, lang)}</Typography> : null}
                                </TableCell>
                                <TableCell align="right">
                                    {canWrite && (item.status === "open" || (item.status === "accepted" && item.jobStatus !== "delivered" && item.jobStatus !== "cancelled")) && (
                                        <Button size="small" color="error" onClick={() => cancel(item.id)}>{t("transporterAdmin.cancel", "Cancel")}</Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {data && !data.requests.length && (
                            <TableRow>
                                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>{t("transporterAdmin.none", "Nothing found.")}</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            {data?.pagination?.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
        </Stack>
    );
}

function TripsTab({ canWrite }) {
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
            const { data: body } = await axiosInstance.get("/transporter/admin/trips", { params: { status, q: query, page } });
            setData(body);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const change = async (id, value) => {
        if (value === "hidden" && !window.confirm(t("transporterAdmin.hideTripConfirm", "Hide this trip? Waiting bookings are refused."))) return;
        try {
            await axiosInstance.patch(`/transporter/admin/trips/${id}`, { status: value });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterAdmin.failed", "Unable to load."));
        }
    };

    return (
        <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <TextField size="small" label={t("transporterAdmin.searchTrips", "A city of the route")} value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (setPage(1), setQuery(q))} sx={{ flex: 1 }} />
                <TextField select size="small" label={t("transporterAdmin.status", "Status")} value={status} onChange={(event) => (setPage(1), setStatus(event.target.value))} sx={{ minWidth: 200 }}>
                    <MenuItem value="">{t("transporterAdmin.all", "All")}</MenuItem>
                    {["open", "full", "cancelled", "hidden"].map((value) => (
                        <MenuItem key={value} value={value}>{tripStatusLabel(t, value)}</MenuItem>
                    ))}
                </TextField>
                <Button variant="contained" onClick={() => (setPage(1), setQuery(q))}>{t("transporterAdmin.searchButton", "Search")}</Button>
            </Stack>
            {error && <Alert severity="error">{error}</Alert>}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 3 }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t("transporterAdmin.trip", "Trip")}</TableCell>
                            <TableCell>{t("transporterAdmin.transporter", "Transporter")}</TableCell>
                            <TableCell align="right">{t("transporterAdmin.bookings", "Bookings")}</TableCell>
                            <TableCell>{t("transporterAdmin.status", "Status")}</TableCell>
                            <TableCell />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(data?.trips || []).map((item) => (
                            <TableRow key={item.id} hover>
                                <TableCell sx={{ maxWidth: 380 }}>
                                    <Typography sx={{ fontWeight: 700 }}>{item.route.split(" → ").map((city) => cityName(city, lang)).join(" → ")}</Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                                        {[formatDateTime(item.departureAt, lang), vehicleLabel(t, item.vehicleType), item.capacityKg ? kg(t, item.kgLeft ?? item.capacityKg, lang) : spaceLabel(t, item.space), tripPriceText(t, item.price, lang)].filter(Boolean).join(" · ")}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                        {t("transporterAdmin.tripCounters", "{{views}} views · {{contacts}} calls · {{alerted}} told", { views: item.views, contacts: item.contacts, alerted: item.alerted })}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Button size="small" href={`/transporter/${item.transporterId}`} target="_blank" rel="noopener noreferrer" sx={{ textTransform: "none", p: 0, minWidth: 0 }}>{item.transporter || "—"}</Button>
                                </TableCell>
                                <TableCell align="right">
                                    {item.accepted} / {item.bookings}
                                    {item.pending ? <Typography variant="caption" sx={{ display: "block", color: "#2563EB" }}>{t("transporterAdmin.pendingBookings", "{{count}} waiting", { count: item.pending })}</Typography> : null}
                                </TableCell>
                                <TableCell>
                                    <Chip size="small" label={tripStatusLabel(t, item.status)} color={item.status === "open" ? "success" : item.status === "hidden" || item.status === "cancelled" ? "error" : "default"} />
                                </TableCell>
                                <TableCell align="right">
                                    {canWrite && (item.status === "hidden" ? (
                                        <Button size="small" onClick={() => change(item.id, "visible")}>{t("transporterAdmin.showTrip", "Show again")}</Button>
                                    ) : (
                                        <Button size="small" color="error" onClick={() => change(item.id, "hidden")}>{t("transporterAdmin.hideTrip", "Hide")}</Button>
                                    ))}
                                </TableCell>
                            </TableRow>
                        ))}
                        {data && !data.trips.length && (
                            <TableRow>
                                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>{t("transporterAdmin.none", "Nothing found.")}</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            {data?.pagination?.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
        </Stack>
    );
}

export default function TransporterAdminPage() {
    const { t } = useTranslation();
    const access = useAdminAccess();
    const canWrite = access.can("transporterModeration", "write");
    const [tab, setTab] = useState("transporters");
    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<LocalShippingOutlinedIcon />} title={t("transporterAdmin.title", "Transporters and requests")} subtitle={t("transporterAdmin.subtitle", "Hide or block a transporter, follow and cancel transport requests.")} />
            <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="transporters" label={t("transporterAdmin.tabs.transporters", "Transporters")} />
                <Tab value="requests" label={t("transporterAdmin.tabs.requests", "Transport requests")} />
                <Tab value="trips" label={t("transporterAdmin.tabs.trips", "Return trips")} />
            </Tabs>
            {tab === "transporters" ? <TransportersTab canWrite={canWrite} /> : tab === "trips" ? <TripsTab canWrite={canWrite} /> : <RequestsTab canWrite={canWrite} />}
        </Box>
    );
}
