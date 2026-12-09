// src/Apps/Companies/Admin/CompanyAdminPage.jsx
//
// Admin › Services & Companies › Companies and verification
// (/admin/services-companies/moderation):
//   - verification: pages asking for the "Verified business" badge (ICE, RC,
//     document photo): verify or refuse with a reason;
//   - companies: search, status (shown / hidden / blocked), open the page.
// API: /api/company/admin/companies, /admin/companies/:id/verification

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Link, MenuItem, Pagination, Paper, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography } from "@mui/material";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import getImageUrl from "../../../utils/getImageUrl";
import CompanyLogo from "../Components/CompanyLogo";
import { categoryLabel, cityName, formatDate, langOf } from "../companyFormat";

const STATUS_COLORS = { active: "success", hidden: "default", blocked: "error" };
const VERIFICATION_COLORS = { none: "default", pending: "warning", verified: "info", rejected: "error" };

function CompaniesTab({ canWrite, verificationOnly = false, onPending }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [status, setStatus] = useState("");
    const [q, setQ] = useState("");
    const [query, setQuery] = useState("");
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [refuse, setRefuse] = useState(null);
    const [note, setNote] = useState("");

    const load = useCallback(async () => {
        try {
            const { data: body } = await axiosInstance.get("/company/admin/companies", { params: { status: verificationOnly ? "" : status, verification: verificationOnly ? "pending" : "", q: query, page } });
            setData(body);
            onPending?.(body.pendingVerifications || 0);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyAdmin.failed", "Unable to load."));
        }
    }, [status, query, page, verificationOnly, onPending, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const change = async (id, value) => {
        try {
            await axiosInstance.patch(`/company/admin/companies/${id}`, { status: value });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyAdmin.failed", "Unable to load."));
        }
    };
    const verify = async (id, value, reason = "") => {
        try {
            await axiosInstance.patch(`/company/admin/companies/${id}/verification`, { status: value, note: reason });
            setRefuse(null);
            setNote("");
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyAdmin.failed", "Unable to load."));
        }
    };

    return (
        <Stack spacing={2}>
            {!verificationOnly && (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                    <TextField size="small" label={t("companyAdmin.search", "Search a name, a service, a city")} value={q} onChange={(event) => setQ(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (setQuery(q), setPage(1))} sx={{ flex: 1 }} />
                    <TextField select size="small" label={t("companyAdmin.status", "Status")} value={status} onChange={(event) => (setStatus(event.target.value), setPage(1))} sx={{ minWidth: 160 }}>
                        <MenuItem value="">{t("companyAdmin.all", "All")}</MenuItem>
                        {["active", "hidden", "blocked"].map((value) => (
                            <MenuItem key={value} value={value}>{t(`companyAdmin.statuses.${value}`, value)}</MenuItem>
                        ))}
                    </TextField>
                    <Button variant="outlined" onClick={() => (setQuery(q), setPage(1))}>{t("companyAdmin.searchButton", "Search")}</Button>
                </Stack>
            )}
            {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: "14px" }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>{t("companyAdmin.company", "Company")}</TableCell>
                            <TableCell>{t("companyAdmin.owner", "Owner")}</TableCell>
                            <TableCell>{verificationOnly ? t("companyAdmin.numbers", "ICE / RC") : t("companyAdmin.activity", "Activity")}</TableCell>
                            <TableCell>{t("companyAdmin.status", "Status")}</TableCell>
                            <TableCell align="right" />
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {(data?.companies || []).map((item) => (
                            <TableRow key={item.id} hover>
                                <TableCell>
                                    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                                        <CompanyLogo company={{ name: item.name, logo: item.logo }} size={36} />
                                        <Box>
                                            <Link href={`/services-companies/${item.id}`} target="_blank" underline="hover" sx={{ fontWeight: 700 }}>{item.name}</Link>
                                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>{categoryLabel(t, item.category)} · {cityName(item.baseCity, lang)}</Typography>
                                        </Box>
                                    </Stack>
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2">{item.owner?.name}</Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{item.owner?.email}</Typography>
                                </TableCell>
                                <TableCell>
                                    {verificationOnly ? (
                                        <Box>
                                            <Typography variant="body2" dir="ltr">ICE {item.verification.ice}</Typography>
                                            <Typography variant="body2">RC {item.verification.rc}</Typography>
                                            {item.verification.legalName && <Typography variant="caption">{item.verification.legalName}</Typography>}
                                            {item.verification.document && (
                                                <Link href={getImageUrl(item.verification.document)} target="_blank" rel="noopener noreferrer" sx={{ display: "block" }}>
                                                    {t("companyAdmin.document", "See the document")}
                                                </Link>
                                            )}
                                            <Link href="https://www.ice.gov.ma/" target="_blank" rel="noopener noreferrer" variant="caption">{t("companyAdmin.checkIce", "Check the ICE")}</Link>
                                        </Box>
                                    ) : (
                                        <Typography variant="caption">
                                            {t("companyAdmin.activityText", "{{views}} views · {{contacts}} contacts · {{services}} services", { views: item.views, contacts: item.contactClicks || 0, services: item.services })}
                                        </Typography>
                                    )}
                                </TableCell>
                                <TableCell>
                                    <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
                                        <Chip size="small" color={STATUS_COLORS[item.status]} label={t(`companyAdmin.statuses.${item.status}`, item.status)} />
                                        <Chip size="small" variant="outlined" color={VERIFICATION_COLORS[item.verification.status]} label={t(`companyAdmin.verification.${item.verification.status}`, item.verification.status)} />
                                    </Stack>
                                </TableCell>
                                <TableCell align="right">
                                    {canWrite && verificationOnly && (
                                        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
                                            <Button size="small" variant="contained" onClick={() => verify(item.id, "verified")}>{t("companyAdmin.verify", "Verify")}</Button>
                                            <Button size="small" color="error" onClick={() => setRefuse(item)}>{t("companyAdmin.refuse", "Refuse")}</Button>
                                        </Stack>
                                    )}
                                    {canWrite && !verificationOnly && (
                                        <TextField select size="small" value={item.status} onChange={(event) => change(item.id, event.target.value)} sx={{ minWidth: 130 }}>
                                            {["active", "hidden", "blocked"].map((value) => (
                                                <MenuItem key={value} value={value}>{t(`companyAdmin.statuses.${value}`, value)}</MenuItem>
                                            ))}
                                        </TextField>
                                    )}
                                    {canWrite && !verificationOnly && item.verification.status === "verified" && (
                                        <Button size="small" color="warning" onClick={() => verify(item.id, "none")}>{t("companyAdmin.removeBadge", "Remove badge")}</Button>
                                    )}
                                </TableCell>
                            </TableRow>
                        ))}
                        {data && !data.companies.length && (
                            <TableRow>
                                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
                                    {verificationOnly ? t("companyAdmin.noPending", "No verification to check.") : t("companyAdmin.none", "Nothing found.")}
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
            {data?.pagination?.totalPages > 1 && <Pagination sx={{ alignSelf: "center" }} count={data.pagination.totalPages} page={page} onChange={(_, value) => setPage(value)} />}
            {verificationOnly && <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("companyAdmin.since", "Oldest requests first.")} {data?.companies?.[0]?.verification?.requestedAt ? formatDate(data.companies[0].verification.requestedAt, lang) : ""}</Typography>}
            <Dialog open={Boolean(refuse)} onClose={() => setRefuse(null)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 800 }}>{t("companyAdmin.refuseTitle", "Refuse the verification")}</DialogTitle>
                <DialogContent>
                    <TextField fullWidth multiline minRows={2} sx={{ mt: 1 }} label={t("companyAdmin.reason", "Reason (sent to the company)")} value={note} onChange={(event) => setNote(event.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }} />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRefuse(null)}>{t("companyApp.actions.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" disabled={note.trim().length < 3} onClick={() => verify(refuse.id, "rejected", note)}>{t("companyAdmin.refuse", "Refuse")}</Button>
                </DialogActions>
            </Dialog>
        </Stack>
    );
}

export default function CompanyAdminPage() {
    const { t } = useTranslation();
    const access = useAdminAccess();
    const canWrite = access.can("companyModeration", "write");
    const [tab, setTab] = useState("verification");
    const [pending, setPending] = useState(0);
    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<BusinessCenterRoundedIcon />} title={t("companyAdmin.title", "Companies and verification")} subtitle={t("companyAdmin.subtitle", "Check the “Verified business” requests, search the pages, hide or block a page.")} />
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="verification" label={<Badge color="warning" badgeContent={pending} sx={{ pr: pending ? 1.5 : 0 }}>{t("companyAdmin.tabs.verification", "Verification")}</Badge>} />
                <Tab value="companies" label={t("companyAdmin.tabs.companies", "Companies")} />
            </Tabs>
            {tab === "verification" && <CompaniesTab key="verification" canWrite={canWrite} verificationOnly onPending={setPending} />}
            {tab === "companies" && <CompaniesTab key="companies" canWrite={canWrite} onPending={setPending} />}
        </Box>
    );
}
