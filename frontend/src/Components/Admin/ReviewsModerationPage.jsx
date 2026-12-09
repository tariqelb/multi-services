// src/Components/Admin/ReviewsModerationPage.jsx
//
// Admin panel › Account › Reviews: the shared reviews of every service.
// Filter by service, kind, visible / hidden, reported; hide, show again or
// delete a review. A review reported 5 times is hidden until checked.
// API: GET /api/reviews/admin/list, PATCH | DELETE /api/reviews/admin/:id
// Section: reviewsModeration (write to change).

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, MenuItem, Pagination, Paper, Stack, TextField, Typography } from "@mui/material";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";

import axiosInstance from "../../api/axiosInstance";
import PageHeader from "../ui/PageHeader";
import { pagePaddingSx } from "../ui/PageContainer";
import ReviewCard from "../Reviews/ReviewCard";
import { personName } from "../Reviews/reviewServices";
import { useAdminAccess } from "./adminSections";

const SERVICES = ["property", "vehicles", "workers", "driver", "transporter", "courier", "restaurant"];
const SERVICE_NAMES = { property: "Property", vehicles: "Vehicles", workers: "Daily worker", driver: "Taxi driver", transporter: "Transporter", courier: "Delivery man", restaurant: "Snacks & Restaurants" };

export default function ReviewsModerationPage() {
    const { t } = useTranslation();
    const canWrite = useAdminAccess().can("reviewsModeration", "write");
    const [filters, setFilters] = useState({ service: "", kind: "", status: "", reported: "true", q: "" });
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const params = Object.fromEntries(Object.entries({ ...filters, page }).filter(([, value]) => value !== ""));
            const { data: body } = await axiosInstance.get("/reviews/admin/list", { params });
            setData(body);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.loadFailed", "Unable to load the reviews."));
        }
    }, [filters, page, t]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const set = (key) => (event) => {
        setPage(1);
        setFilters((current) => ({ ...current, [key]: event.target.value }));
    };
    const act = async (review, action) => {
        try {
            if (action === "delete") await axiosInstance.delete(`/reviews/admin/${review.id}`);
            else await axiosInstance.patch(`/reviews/admin/${review.id}`, { status: action, clearReports: action === "visible" });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.actionFailed", "Something went wrong. Please try again."));
        }
    };
    const serviceName = (service) => t(`reviews.admin.services.${service}`, SERVICE_NAMES[service]);

    return (
        <Box sx={{ ...pagePaddingSx, maxWidth: 1100, mx: "auto", width: "100%", boxSizing: "border-box" }}>
            <PageHeader icon={<ReviewsOutlinedIcon />} title={t("reviews.admin.title", "Reviews")} subtitle={t("reviews.admin.subtitle", "The reviews of every service. Check the reported ones, hide or delete what breaks the rules.")} />
            <Paper variant="outlined" sx={{ p: 2, borderRadius: "16px", mb: 2 }}>
                <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", md: "repeat(5, minmax(0,1fr))" } }}>
                    <TextField select size="small" label={t("reviews.admin.service", "Service")} value={filters.service} onChange={set("service")}>
                        <MenuItem value="">{t("reviews.admin.all", "All")}</MenuItem>
                        {SERVICES.map((service) => (
                            <MenuItem key={service} value={service}>{serviceName(service)}</MenuItem>
                        ))}
                    </TextField>
                    <TextField select size="small" label={t("reviews.admin.kind", "Kind")} value={filters.kind} onChange={set("kind")}>
                        <MenuItem value="">{t("reviews.admin.all", "All")}</MenuItem>
                        <MenuItem value="profile">{t("reviews.profileReview", "Profile review")}</MenuItem>
                        <MenuItem value="deal">{t("reviews.verified", "Verified")}</MenuItem>
                    </TextField>
                    <TextField select size="small" label={t("reviews.admin.status", "Status")} value={filters.status} onChange={set("status")}>
                        <MenuItem value="">{t("reviews.admin.all", "All")}</MenuItem>
                        <MenuItem value="visible">{t("reviews.admin.visible", "Visible")}</MenuItem>
                        <MenuItem value="hidden">{t("reviews.admin.hidden", "Hidden")}</MenuItem>
                    </TextField>
                    <TextField select size="small" label={t("reviews.admin.reported", "Reported")} value={filters.reported} onChange={set("reported")}>
                        <MenuItem value="">{t("reviews.admin.all", "All")}</MenuItem>
                        <MenuItem value="true">{t("reviews.admin.reportedOnly", "Reported only")}</MenuItem>
                    </TextField>
                    <TextField size="small" label={t("reviews.admin.search", "Words in the comment")} value={filters.q} onChange={set("q")} />
                </Box>
            </Paper>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {!data ? (
                <Stack sx={{ alignItems: "center", py: 6 }}><CircularProgress /></Stack>
            ) : data.reviews.length === 0 ? (
                <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>{t("reviews.admin.none", "No review here.")}</Typography>
            ) : (
                <Stack spacing={1.5}>
                    {data.reviews.map((review) => (
                        <Box key={review.id} sx={{ opacity: review.status === "hidden" ? 0.7 : 1 }}>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 0.75, alignItems: "center" }}>
                                <Chip size="small" label={serviceName(review.service)} />
                                <Chip size="small" variant="outlined" label={`→ ${personName(review.reviewed)}`} />
                                {review.status === "hidden" && <Chip size="small" color="warning" label={t("reviews.admin.hidden", "Hidden")} />}
                                {review.reportCount > 0 && <Chip size="small" color="error" icon={<FlagOutlinedIcon />} label={t("reviews.admin.reports", "{{count}} reports", { count: review.reportCount })} />}
                            </Stack>
                            <ReviewCard
                                review={{ ...review, canReply: false }}
                                actions={
                                    canWrite ? (
                                        <>
                                            {review.status === "visible" ? (
                                                <Button size="small" startIcon={<VisibilityOffOutlinedIcon />} onClick={() => act(review, "hidden")} sx={{ textTransform: "none" }}>
                                                    {t("reviews.admin.hide", "Hide")}
                                                </Button>
                                            ) : (
                                                <Button size="small" startIcon={<VisibilityOutlinedIcon />} onClick={() => act(review, "visible")} sx={{ textTransform: "none" }}>
                                                    {t("reviews.admin.show", "Show again")}
                                                </Button>
                                            )}
                                            {review.reportCount > 0 && review.status === "visible" && (
                                                <Button size="small" onClick={() => act(review, "visible")} sx={{ textTransform: "none" }}>
                                                    {t("reviews.admin.keep", "Keep (clear the reports)")}
                                                </Button>
                                            )}
                                            <Button size="small" color="error" startIcon={<DeleteOutlineRoundedIcon />} onClick={() => act(review, "delete")} sx={{ textTransform: "none" }}>
                                                {t("reviews.delete", "Delete")}
                                            </Button>
                                        </>
                                    ) : null
                                }
                            />
                            {review.reports?.length > 0 && (
                                <Stack spacing={0.25} sx={{ mt: 0.75, pl: 1 }}>
                                    {review.reports.filter((report) => report.reason).map((report, index) => (
                                        <Typography key={index} variant="caption" sx={{ color: "error.main" }}>
                                            {t("reviews.admin.reason", "Report")}: {report.reason}
                                        </Typography>
                                    ))}
                                </Stack>
                            )}
                        </Box>
                    ))}
                    {data.pagination.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_event, value) => setPage(value)} />}
                </Stack>
            )}
        </Box>
    );
}
