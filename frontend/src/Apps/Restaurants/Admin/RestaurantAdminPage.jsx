// src/Apps/Restaurants/Admin/RestaurantAdminPage.jsx
//
// Admin › Snacks & Restaurants › Restaurants (/admin/restaurants/moderation):
// search the pages, see the owner, the menu, the activity and the rating,
// show / hide / block a page, open it.
// API: /api/restaurant/admin/restaurants, PATCH /admin/restaurants/:id

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Link, MenuItem, Pagination, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from "@mui/material";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import RestaurantLogo from "../Components/RestaurantLogo";
import { cityName, cuisineLabel, formatDate, langOf } from "../restaurantFormat";

const STATUS_COLORS = { active: "success", hidden: "default", blocked: "error" };

export default function RestaurantAdminPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const access = useAdminAccess();
    const canWrite = access.can("restaurantModeration", "write");
    const [status, setStatus] = useState("");
    const [q, setQ] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data: body } = await axiosInstance.get("/restaurant/admin/restaurants", { params: { status, q: query, page } });
            setData(body);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("restaurantAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, t]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const change = async (id, value) => {
        try {
            await axiosInstance.patch(`/restaurant/admin/restaurants/${id}`, { status: value });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("restaurantAdmin.failed", "Unable to load."));
        }
    };

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<RestaurantRoundedIcon />} title={t("restaurantAdmin.title", "Snacks and restaurants")} subtitle={t("restaurantAdmin.subtitle", "Search the pages, check a menu, hide or block a page.")} />
            <Stack spacing={2} sx={{ mt: 2 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <TextField size="small" label={t("restaurantAdmin.search", "Search a name, a dish, a city")} value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (setQuery(q), setPage(1))} sx={{ flex: 1 }} />
                    <TextField select size="small" label={t("restaurantAdmin.status", "Status")} value={status} onChange={(event) => (setStatus(event.target.value), setPage(1))} sx={{ minWidth: 160 }}>
                        <MenuItem value="">{t("restaurantAdmin.all", "All")}</MenuItem>
                        {["active", "hidden", "blocked"].map((value) => (
                            <MenuItem key={value} value={value}>{t(`restaurantAdmin.statuses.${value}`, value)}</MenuItem>
                        ))}
                    </TextField>
                    <Button variant="outlined" onClick={() => (setQuery(q), setPage(1))}>{t("restaurantAdmin.searchButton", "Search")}</Button>
                </Stack>
                {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
                <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: "14px" }}>
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>{t("restaurantAdmin.restaurant", "Restaurant")}</TableCell>
                                <TableCell>{t("restaurantAdmin.owner", "Owner")}</TableCell>
                                <TableCell>{t("restaurantAdmin.activity", "Activity")}</TableCell>
                                <TableCell>{t("restaurantAdmin.status", "Status")}</TableCell>
                                <TableCell align="right" />
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {(data?.restaurants || []).map((item) => (
                                <TableRow key={item.id} hover>
                                    <TableCell>
                                        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                                            <RestaurantLogo restaurant={{ name: item.name, logo: item.logo }} size={36} />
                                            <Box>
                                                <Link href={`/restaurants/${item.id}`} target="_blank" underline="hover" sx={{ fontWeight: 700 }}>{item.name}</Link>
                                                <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                                                    {[...(item.cuisines || []).slice(0, 2).map((value) => cuisineLabel(t, value)), cityName(item.city, lang)].join(" · ")}
                                                </Typography>
                                            </Box>
                                        </Stack>
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2">{item.owner?.name}</Typography>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{item.owner?.email}</Typography>
                                    </TableCell>
                                    <TableCell>
                                        <Typography variant="body2">{t("restaurantAdmin.activityText", "{{dishes}} dishes · {{views}} views · {{contacts}} contacts", { dishes: item.dishes, views: item.views, contacts: item.contactClicks })}</Typography>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                            {item.rating?.count ? `★ ${Number(item.rating.average).toFixed(1)} (${item.rating.count})` : t("restaurantApp.rating.new", "New")} · {formatDate(item.createdAt, lang)}
                                        </Typography>
                                    </TableCell>
                                    <TableCell>
                                        <Chip size="small" color={STATUS_COLORS[item.status]} label={t(`restaurantAdmin.statuses.${item.status}`, item.status)} />
                                    </TableCell>
                                    <TableCell align="right">
                                        {canWrite && (
                                            <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
                                                {item.status !== "active" && <Button size="small" onClick={() => change(item.id, "active")}>{t("restaurantAdmin.show", "Show")}</Button>}
                                                {item.status !== "hidden" && <Button size="small" color="inherit" onClick={() => change(item.id, "hidden")}>{t("restaurantAdmin.hide", "Hide")}</Button>}
                                                {item.status !== "blocked" && <Button size="small" color="error" onClick={() => change(item.id, "blocked")}>{t("restaurantAdmin.block", "Block")}</Button>}
                                            </Stack>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {data && !data.restaurants.length && (
                                <TableRow>
                                    <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>{t("restaurantAdmin.none", "Nothing found.")}</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                {data?.pagination?.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
            </Stack>
        </Box>
    );
}
