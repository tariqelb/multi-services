// src/Apps/Driver/Admin/TaxiModerationPage.jsx
//
// Admin › Taxi Driver › Reports & blocking (/admin/driver/moderation):
//   Reports  what users reported about drivers and clients: resolve, dismiss,
//            add a note, block the person (as a driver or as a client)
//   Blocked  who is blocked from the Taxi service; unblock
//   "Block someone": find a person by name, email or phone.
// A blocked driver: profile blocked (hidden, offline), prices withdrawn, coming
// trips cancelled. A blocked client: cannot ask for a taxi nor book a trip.
// API: /api/driver/admin/reports, /blocks, /people

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Avatar,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    InputAdornment,
    Pagination,
    Paper,
    Stack,
    Tab,
    Tabs,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";
import GavelOutlinedIcon from "@mui/icons-material/GavelOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import LocalTaxiOutlinedIcon from "@mui/icons-material/LocalTaxiOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useAdminAccess } from "../../../Components/Admin/adminSections";
import getImageUrl from "../../../utils/getImageUrl";
import { formatDateTime, langOf } from "../driverFormat";

const REASON_TEXTS = {
    dangerousDriving: "Dangerous driving",
    rude: "Rude or aggressive",
    overcharged: "Asked more than the agreed price",
    noShow: "Did not come",
    carCondition: "Taxi in bad condition or not the one shown",
    harassment: "Harassment or inappropriate behaviour",
    fakeProfile: "Fake profile or not a taxi driver",
    didNotPay: "Did not pay",
    fakeRequest: "Fake request",
    other: "Something else",
};
const STATUS_TONES = { open: "warning", resolved: "success", dismissed: "default" };

function Person({ person, caption }) {
    if (!person) return null;
    return (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
            <Avatar src={person.profileImage ? getImageUrl(person.profileImage) : undefined} sx={{ width: 36, height: 36 }}>
                {String(person.name || "?").charAt(0)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }} noWrap>
                    {person.name || "—"}
                </Typography>
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }} noWrap>
                    {[caption, person.email, person.phone].filter(Boolean).join(" · ")}
                </Typography>
            </Box>
        </Stack>
    );
}

/** Confirm a block: driver or client, with a reason. */
function BlockDialog({ target, onClose, onDone }) {
    const { t } = useTranslation();
    const [scope, setScope] = useState(target?.scope || "driver");
    const [reason, setReason] = useState(target?.reason || "");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!target) return;
        queueMicrotask(() => {
            setScope(target.scope || "driver");
            setReason(target.reason || "");
            setError("");
        });
    }, [target]);

    const send = async () => {
        try {
            setBusy(true);
            await axiosInstance.post("/driver/admin/blocks", { userId: target.person.id, scope, reason, reportId: target.reportId || null });
            onDone();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("taxiAdmin.blockFailed", "Unable to block this person."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Dialog open={Boolean(target)} onClose={onClose} fullWidth maxWidth="xs">
            <DialogTitle>{t("taxiAdmin.blockTitle", "Block from the Taxi service")}</DialogTitle>
            <DialogContent>
                {target && <Person person={target.person} />}
                <ToggleButtonGroup exclusive fullWidth size="small" value={scope} onChange={(_, value) => value && setScope(value)} sx={{ mt: 2 }}>
                    <ToggleButton value="driver">{t("taxiAdmin.asDriver", "As a driver")}</ToggleButton>
                    <ToggleButton value="client">{t("taxiAdmin.asClient", "As a client")}</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5 }}>
                    {scope === "driver"
                        ? t("taxiAdmin.driverEffect", "His driver profile is hidden and blocked, his prices are withdrawn and his coming shared trips are cancelled.")
                        : t("taxiAdmin.clientEffect", "He cannot ask for a taxi nor book a shared trip; his open requests are cancelled.")}
                </Typography>
                <TextField fullWidth multiline minRows={2} sx={{ mt: 2 }} label={t("taxiAdmin.reason", "Reason (kept for the team)")} value={reason} onChange={(event) => setReason(event.target.value)} inputProps={{ maxLength: 500 }} />
                {error && (
                    <Alert severity="error" sx={{ mt: 1.5 }}>
                        {error}
                    </Alert>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t("driverApp.actions.cancel", "Cancel")}</Button>
                <Button color="error" variant="contained" startIcon={<BlockOutlinedIcon />} disabled={busy} onClick={send}>
                    {t("taxiAdmin.block", "Block")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

/** Find someone to block. */
function FindPersonDialog({ open, onClose, onPick }) {
    const { t } = useTranslation();
    const [q, setQ] = useState("");
    const [people, setPeople] = useState([]);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!open || q.trim().length < 2) return undefined;
        const timer = setTimeout(async () => {
            setBusy(true);
            try {
                const { data } = await axiosInstance.get("/driver/admin/people", { params: { q } });
                setPeople(data.people || []);
            } catch {
                setPeople([]);
            } finally {
                setBusy(false);
            }
        }, 350);
        return () => clearTimeout(timer);
    }, [q, open]);

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle>{t("taxiAdmin.findTitle", "Block someone")}</DialogTitle>
            <DialogContent>
                <TextField
                    autoFocus
                    fullWidth
                    sx={{ mt: 1 }}
                    placeholder={t("taxiAdmin.findHint", "Name, email or phone")}
                    value={q}
                    onChange={(event) => setQ(event.target.value)}
                    InputProps={{ startAdornment: <InputAdornment position="start">{busy ? <CircularProgress size={18} /> : <SearchRoundedIcon />}</InputAdornment> }}
                />
                <Stack spacing={1} sx={{ mt: 2 }}>
                    {(q.trim().length >= 2 ? people : []).map((person) => (
                        <Paper key={person.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Person person={person} caption={person.driver ? t("taxiAdmin.hasDriverProfile", "Taxi driver · {{city}}", { city: person.driver.baseCity }) : ""} />
                                    {person.blocked.length > 0 && (
                                        <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                                            {person.blocked.map((scope) => (
                                                <Chip key={scope} size="small" color="error" label={scope === "driver" ? t("taxiAdmin.blockedDriver", "Blocked as driver") : t("taxiAdmin.blockedClient", "Blocked as client")} />
                                            ))}
                                        </Stack>
                                    )}
                                </Box>
                                <Button size="small" color="error" onClick={() => onPick({ person, scope: person.driver ? "driver" : "client" })}>
                                    {t("taxiAdmin.block", "Block")}
                                </Button>
                            </Stack>
                        </Paper>
                    ))}
                    {q.trim().length >= 2 && !busy && !people.length && <Typography sx={{ color: "text.secondary" }}>{t("taxiAdmin.nobody", "Nobody found.")}</Typography>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t("taxiAdmin.close", "Close")}</Button>
            </DialogActions>
        </Dialog>
    );
}

function ReportsTab({ canWrite, onBlock, reloadKey }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [status, setStatus] = useState("open");
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [notes, setNotes] = useState({});

    const load = useCallback(async () => {
        try {
            const { data: response } = await axiosInstance.get("/driver/admin/reports", { params: { status, page } });
            setData(response);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("taxiAdmin.loadFailed", "Unable to load."));
        }
    }, [status, page, t]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load, reloadKey]);

    const update = async (report, patch) => {
        try {
            await axiosInstance.patch(`/driver/admin/reports/${report.id}`, { adminNote: notes[report.id] ?? report.adminNote, ...patch });
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("taxiAdmin.saveFailed", "Unable to save."));
        }
    };

    const counts = data?.counts || {};
    return (
        <Stack spacing={2}>
            <ToggleButtonGroup exclusive size="small" value={status} onChange={(_, value) => {
                    if (!value) return;
                    setStatus(value);
                    setPage(1);
                }} sx={{ flexWrap: "wrap" }}>
                {["open", "resolved", "dismissed", "all"].map((value) => (
                    <ToggleButton key={value} value={value} sx={{ textTransform: "none" }}>
                        {t(`taxiAdmin.status.${value}`, value)}
                        {counts[value] != null ? ` (${counts[value]})` : ""}
                    </ToggleButton>
                ))}
            </ToggleButtonGroup>
            {error && <Alert severity="error">{error}</Alert>}
            {!data ? (
                <Stack sx={{ alignItems: "center", py: 5 }}>
                    <CircularProgress />
                </Stack>
            ) : !data.reports?.length ? (
                <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 3, color: "text.secondary" }}>
                    {t("taxiAdmin.noReport", "No report here.")}
                </Paper>
            ) : (
                data.reports.map((report) => (
                    <Paper key={report.id} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3, borderInlineStart: "4px solid", borderInlineStartColor: report.status === "open" ? "warning.main" : "divider" }}>
                        <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: { md: "flex-start" } }}>
                            <Stack spacing={1.25} sx={{ flex: 1, minWidth: 0 }}>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                                    <Chip size="small" icon={<FlagOutlinedIcon />} color="error" variant="outlined" label={t(`driverApp.report.reasons.${report.reason}`, REASON_TEXTS[report.reason] || report.reason)} />
                                    <Chip size="small" label={report.role === "driver" ? t("taxiAdmin.reportedDriver", "About a driver") : t("taxiAdmin.reportedClient", "About a client")} />
                                    <Chip size="small" color={STATUS_TONES[report.status]} label={t(`taxiAdmin.status.${report.status}`, report.status)} />
                                    {report.timesReported > 1 && <Chip size="small" color="error" label={t("taxiAdmin.times", "Reported {{count}} times", { count: report.timesReported })} />}
                                    {report.reportedBlocked && <Chip size="small" color="error" icon={<BlockOutlinedIcon />} label={t("taxiAdmin.alreadyBlocked", "Blocked")} />}
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                        {formatDateTime(report.createdAt, lang)}
                                    </Typography>
                                </Stack>
                                <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>
                                            {t("taxiAdmin.reported", "Reported")}
                                        </Typography>
                                        <Person person={report.reported} />
                                    </Box>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>
                                            {t("taxiAdmin.by", "By")}
                                        </Typography>
                                        <Person person={report.reporter} />
                                    </Box>
                                </Box>
                                {report.comment && (
                                    <Typography variant="body2" sx={{ bgcolor: "neutral.50", p: 1.25, borderRadius: 2, overflowWrap: "anywhere" }}>
                                        “{report.comment}”
                                    </Typography>
                                )}
                                <Stack direction="row" spacing={1.5}>
                                    {report.rideId && (
                                        <Typography component="a" href={`/driver/rides/${report.rideId}`} variant="caption" sx={{ color: "primary.main" }}>
                                            {t("taxiAdmin.ride", "Ride {{id}}", { id: report.rideId.slice(-6) })}
                                        </Typography>
                                    )}
                                    {report.tripId && (
                                        <Typography component="a" href={`/driver/trips/${report.tripId}`} variant="caption" sx={{ color: "primary.main" }}>
                                            {t("taxiAdmin.trip", "Shared trip")}
                                        </Typography>
                                    )}
                                </Stack>
                            </Stack>
                            <Stack spacing={1} sx={{ width: { md: 280 }, flexShrink: 0 }}>
                                <TextField
                                    size="small"
                                    multiline
                                    minRows={2}
                                    label={t("taxiAdmin.note", "Team note")}
                                    value={notes[report.id] ?? report.adminNote ?? ""}
                                    onChange={(event) => setNotes((current) => ({ ...current, [report.id]: event.target.value }))}
                                    disabled={!canWrite}
                                />
                                {canWrite && (
                                    <Stack direction="row" spacing={1}>
                                        {report.status !== "resolved" && (
                                            <Button size="small" variant="outlined" color="success" onClick={() => update(report, { status: "resolved" })} sx={{ flex: 1 }}>
                                                {t("taxiAdmin.resolve", "Resolved")}
                                            </Button>
                                        )}
                                        {report.status !== "dismissed" && (
                                            <Button size="small" variant="outlined" onClick={() => update(report, { status: "dismissed" })} sx={{ flex: 1 }}>
                                                {t("taxiAdmin.dismiss", "Dismiss")}
                                            </Button>
                                        )}
                                        {report.status !== "open" && (
                                            <Button size="small" onClick={() => update(report, { status: "open" })} sx={{ flex: 1 }}>
                                                {t("taxiAdmin.reopen", "Reopen")}
                                            </Button>
                                        )}
                                    </Stack>
                                )}
                                {canWrite && !report.reportedBlocked && (
                                    <Button size="small" color="error" variant="contained" startIcon={<BlockOutlinedIcon />} onClick={() => onBlock({ person: report.reported, scope: report.role, reportId: report.id, reason: notes[report.id] || "" })}>
                                        {report.role === "driver" ? t("taxiAdmin.blockDriver", "Block this driver") : t("taxiAdmin.blockClient", "Block this client")}
                                    </Button>
                                )}
                            </Stack>
                        </Stack>
                    </Paper>
                ))
            )}
            {data?.pagination?.totalPages > 1 && <Pagination page={page} count={data.pagination.totalPages} onChange={(_, value) => setPage(value)} sx={{ alignSelf: "center" }} />}
        </Stack>
    );
}

function BlocksTab({ canWrite, reloadKey }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [blocks, setBlocks] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/driver/admin/blocks");
            setBlocks(data.blocks || []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("taxiAdmin.loadFailed", "Unable to load."));
        }
    }, [t]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load, reloadKey]);

    const unblock = async (block) => {
        try {
            await axiosInstance.delete(`/driver/admin/blocks/${block.id}`);
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("taxiAdmin.saveFailed", "Unable to save."));
        }
    };

    if (!blocks) return error ? <Alert severity="error">{error}</Alert> : <Stack sx={{ alignItems: "center", py: 5 }}><CircularProgress /></Stack>;

    return (
        <Stack spacing={1.25}>
            {error && <Alert severity="error">{error}</Alert>}
            {!blocks.length && (
                <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 3, color: "text.secondary" }}>
                    {t("taxiAdmin.noBlock", "Nobody is blocked.")}
                </Paper>
            )}
            {blocks.map((block) => (
                <Paper key={block.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" } }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Person person={block.person} />
                            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
                                {[formatDateTime(block.createdAt, lang), block.blockedBy ? t("taxiAdmin.blockedBy", "by {{name}}", { name: block.blockedBy }) : "", block.reason].filter(Boolean).join(" · ")}
                            </Typography>
                        </Box>
                        <Chip color="error" icon={block.scope === "driver" ? <LocalTaxiOutlinedIcon /> : <BlockOutlinedIcon />} label={block.scope === "driver" ? t("taxiAdmin.blockedDriver", "Blocked as driver") : t("taxiAdmin.blockedClient", "Blocked as client")} />
                        {canWrite && (
                            <Button size="small" variant="outlined" onClick={() => unblock(block)}>
                                {t("taxiAdmin.unblock", "Unblock")}
                            </Button>
                        )}
                    </Stack>
                </Paper>
            ))}
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {t("taxiAdmin.unblockHint", "An unblocked driver finds his profile hidden: he shows it again from My profile.")}
            </Typography>
        </Stack>
    );
}

export default function TaxiModerationPage() {
    const { t } = useTranslation();
    const access = useAdminAccess();
    const canWrite = access.can("taxiModeration", "write");
    const [tab, setTab] = useState("reports");
    const [blockTarget, setBlockTarget] = useState(null);
    const [finding, setFinding] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [notice, setNotice] = useState("");

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<GavelOutlinedIcon />}
                title={t("taxiAdmin.title", "Taxi reports & blocking")}
                subtitle={t("taxiAdmin.subtitle", "What users report about taxi drivers and clients, and who is blocked from the Taxi service.")}
                action={
                    canWrite ? (
                        <Button variant="contained" color="error" startIcon={<BlockOutlinedIcon />} onClick={() => setFinding(true)}>
                            {t("taxiAdmin.findTitle", "Block someone")}
                        </Button>
                    ) : null
                }
            />
            {notice && (
                <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2 }}>
                    {notice}
                </Alert>
            )}
            <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 2 }}>
                <Tab value="reports" icon={<FlagOutlinedIcon />} iconPosition="start" label={t("taxiAdmin.tabReports", "Reports")} />
                <Tab value="blocks" icon={<BlockOutlinedIcon />} iconPosition="start" label={t("taxiAdmin.tabBlocks", "Blocked")} />
            </Tabs>
            {tab === "reports" ? <ReportsTab canWrite={canWrite} onBlock={setBlockTarget} reloadKey={reloadKey} /> : <BlocksTab canWrite={canWrite} reloadKey={reloadKey} />}

            <FindPersonDialog
                open={finding}
                onClose={() => setFinding(false)}
                onPick={(target) => {
                    setFinding(false);
                    setBlockTarget(target);
                }}
            />
            <BlockDialog
                target={blockTarget}
                onClose={() => setBlockTarget(null)}
                onDone={() => {
                    setBlockTarget(null);
                    setReloadKey((key) => key + 1);
                    setNotice(t("taxiAdmin.blocked", "Blocked from the Taxi service."));
                }}
            />
        </Box>
    );
}
