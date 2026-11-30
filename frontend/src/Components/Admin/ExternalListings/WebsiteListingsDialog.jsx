// src/Components/Admin/ExternalListings/WebsiteListingsDialog.jsx
//
// Admin > External listings (property, vehicles, daily worker): a click on a
// website card opens every listing saved from that website, with its link.
// The administrator chooses what to keep: any listing can be deleted, even
// one still available on the website. Deleted listings are not collected
// again, unless "Do not collect them again" is unticked.
//
//   <WebsiteListingsDialog
//       api="/vehicles/external-listings"      // service API
//       website={{ sourceName, hostname }}     // null = closed
//       describe={(listing) => "Sale · Car"}   // optional, service details
//       onClose={...}
//       onRemoved={(count) => reloadWebsites()}
//   />
//
// API: GET {api}/websites/:hostname/listings, POST {api}/websites/:hostname/listings/remove

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Avatar,
    Box,
    Button,
    Checkbox,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    FormControlLabel,
    IconButton,
    InputAdornment,
    Link,
    Pagination,
    Stack,
    TextField,
    Tooltip,
    Typography,
    useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ImageNotSupportedOutlinedIcon from "@mui/icons-material/ImageNotSupportedOutlined";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";

import axiosInstance from "../../../api/axiosInstance";

const PER_PAGE = 50;
const STATUSES = ["", "active", "unavailable", "error"];
const STATUS_COLOR = { active: "success", unavailable: "warning", error: "error" };

function useDebounced(value, delay = 350) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const timer = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(timer);
    }, [value, delay]);
    return debounced;
}

export default function WebsiteListingsDialog({ api, website, describe, onClose, onRemoved }) {
    const { t, i18n } = useTranslation();
    const theme = useTheme();
    const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
    const locale = String(i18n.language).startsWith("ar") ? "ar-MA" : String(i18n.language).startsWith("fr") ? "fr-FR" : "en-GB";
    const tr = (key, fallback, options) => t(`externalWebsiteListings.${key}`, fallback, options);

    const hostname = website?.hostname || "";
    const [status, setStatus] = useState("");
    const [search, setSearch] = useState("");
    const q = useDebounced(search.trim());
    const [page, setPage] = useState(1);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [selected, setSelected] = useState(() => new Set());
    const [confirm, setConfirm] = useState(null); // ids to delete
    const [remember, setRemember] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    // Another website: start again.
    const [shownHost, setShownHost] = useState(hostname);
    if (shownHost !== hostname) {
        setShownHost(hostname);
        setStatus("");
        setSearch("");
        setPage(1);
        setData(null);
        setNotice("");
        setSelected(new Set());
    }

    useEffect(() => {
        if (!hostname) return undefined;
        let cancelled = false;
        Promise.resolve().then(() => {
            if (cancelled) return;
            setLoading(true);
            setError("");
        });
        axiosInstance
            .get(`${api}/websites/${encodeURIComponent(hostname)}/listings`, { params: { page, limit: PER_PAGE, status: status || undefined, q: q || undefined } })
            .then(({ data: body }) => {
                if (cancelled) return;
                setData(body);
                // Keep only what is still on screen.
                setSelected((current) => new Set([...current].filter((id) => body.listings.some((listing) => listing._id === id))));
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || tr("loadError", "Could not load the listings of this website.")))
            .finally(() => !cancelled && setLoading(false));
        return () => {
            cancelled = true;
        };
        // tr is rebuilt each render; the language is enough.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, hostname, page, status, q, reloadKey, i18n.language]);

    const listings = useMemo(() => data?.listings || [], [data]);
    const counts = data?.counts || { total: 0, active: 0, unavailable: 0, error: 0 };
    const pages = data?.pagination?.pages || 1;
    const allChecked = listings.length > 0 && listings.every((listing) => selected.has(listing._id));

    const toggle = (id) =>
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    const toggleAll = () => setSelected(allChecked ? new Set() : new Set(listings.map((listing) => listing._id)));

    const remove = useCallback(async () => {
        if (!confirm?.length) return;
        setDeleting(true);
        setError("");
        try {
            const { data: body } = await axiosInstance.post(`${api}/websites/${encodeURIComponent(hostname)}/listings/remove`, { ids: confirm, remember });
            setNotice(
                body.remembered
                    ? tr("removedRemembered", "{{count}} listings deleted. They will not be collected again.", { count: body.removed })
                    : tr("removed", "{{count}} listings deleted.", { count: body.removed })
            );
            setSelected(new Set());
            setConfirm(null);
            // The last listing of the last page: go back one page.
            if (listings.length <= confirm.length && page > 1) setPage(page - 1);
            else setReloadKey((key) => key + 1);
            onRemoved?.(body.removed);
        } catch (requestError) {
            setError(requestError.response?.data?.message || tr("removeError", "Could not delete these listings."));
            setConfirm(null);
        } finally {
            setDeleting(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, hostname, confirm, remember, listings.length, page, onRemoved]);

    const statusLabel = (value) =>
        ({
            "": tr("status.all", "All ({{count}})", { count: counts.total }),
            active: tr("status.active", "Available ({{count}})", { count: counts.active }),
            unavailable: tr("status.unavailable", "Unavailable ({{count}})", { count: counts.unavailable }),
            error: tr("status.error", "Error ({{count}})", { count: counts.error }),
        })[value];

    return (
        <>
            <Dialog open={Boolean(website)} onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen} scroll="paper">
                <DialogTitle sx={{ pr: 7 }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minWidth: 0 }}>
                        <Avatar variant="rounded" sx={{ bgcolor: "primary.50", color: "primary.main", width: 40, height: 40 }}>
                            <LanguageRoundedIcon />
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }} noWrap>
                                {tr("title", "Listings of {{name}}", { name: website?.sourceName || hostname })}
                            </Typography>
                            <Link href={`https://${hostname}`} target="_blank" rel="noopener noreferrer" variant="caption" underline="hover">
                                {hostname}
                            </Link>
                        </Box>
                    </Stack>
                    <IconButton onClick={onClose} aria-label={tr("close", "Close")} sx={{ position: "absolute", insetInlineEnd: 12, top: 12 }}>
                        <CloseRoundedIcon />
                    </IconButton>
                </DialogTitle>

                <DialogContent dividers sx={{ p: { xs: 1.5, sm: 2.5 } }}>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                        {tr("help", "Open a link to check it. Delete what you do not want in the application, even listings still available on the website.")}
                    </Typography>

                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 2, alignItems: { sm: "center" } }}>
                        <TextField
                            size="small"
                            value={search}
                            onChange={(event) => {
                                setSearch(event.target.value);
                                setPage(1);
                            }}
                            placeholder={tr("search", "Search a title or a link")}
                            sx={{ flex: 1 }}
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <SearchRoundedIcon fontSize="small" />
                                        </InputAdornment>
                                    ),
                                },
                            }}
                        />
                    </Stack>
                    <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75, mb: 2 }}>
                        {STATUSES.map((value) => (
                            <Chip
                                key={value || "all"}
                                label={statusLabel(value)}
                                color={status === value ? "primary" : "default"}
                                variant={status === value ? "filled" : "outlined"}
                                onClick={() => {
                                    setStatus(value);
                                    setPage(1);
                                }}
                            />
                        ))}
                    </Stack>

                    {notice && (
                        <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2 }}>
                            {notice}
                        </Alert>
                    )}
                    {error && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {error}
                        </Alert>
                    )}

                    {listings.length > 0 && (
                        <Stack
                            direction="row"
                            sx={{ alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap", px: 1, py: 0.5, mb: 1, borderRadius: 2, bgcolor: "action.hover" }}
                        >
                            <FormControlLabel
                                control={<Checkbox size="small" checked={allChecked} indeterminate={!allChecked && selected.size > 0} onChange={toggleAll} />}
                                label={<Typography variant="body2">{tr("selectPage", "Select this page")}</Typography>}
                            />
                            <Button
                                size="small"
                                color="error"
                                variant="contained"
                                startIcon={<DeleteOutlineRoundedIcon />}
                                disabled={!selected.size}
                                onClick={() => setConfirm([...selected])}
                                sx={{ textTransform: "none", fontWeight: 700 }}
                            >
                                {tr("deleteSelected", "Delete selected ({{count}})", { count: selected.size })}
                            </Button>
                        </Stack>
                    )}

                    {loading && !data ? (
                        <Stack sx={{ alignItems: "center", py: 6 }}>
                            <CircularProgress />
                        </Stack>
                    ) : listings.length === 0 ? (
                        <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>{tr("empty", "No listing saved from this website.")}</Typography>
                    ) : (
                        <Stack spacing={1} sx={{ opacity: loading ? 0.6 : 1 }}>
                            {listings.map((listing) => {
                                const extra = describe ? describe(listing) : "";
                                const price = Number.isFinite(Number(listing.price)) && listing.price !== null ? `${Number(listing.price).toLocaleString(locale)} ${listing.currency || "MAD"}` : "";
                                return (
                                    <Stack
                                        key={listing._id}
                                        direction="row"
                                        spacing={1.25}
                                        sx={{
                                            alignItems: "center",
                                            p: 1,
                                            borderRadius: 2,
                                            border: "1px solid",
                                            borderColor: selected.has(listing._id) ? "error.light" : "divider",
                                            bgcolor: selected.has(listing._id) ? "rgba(239,68,68,0.04)" : "background.paper",
                                            minWidth: 0,
                                        }}
                                    >
                                        <Checkbox size="small" checked={selected.has(listing._id)} onChange={() => toggle(listing._id)} inputProps={{ "aria-label": listing.title }} />
                                        <Avatar
                                            variant="rounded"
                                            src={listing.imageUrl || undefined}
                                            slotProps={{ img: { referrerPolicy: "no-referrer", loading: "lazy" } }}
                                            sx={{ width: 56, height: 56, bgcolor: "grey.100", color: "text.disabled", display: { xs: "none", sm: "flex" } }}
                                        >
                                            <ImageNotSupportedOutlinedIcon />
                                        </Avatar>
                                        <Box sx={{ minWidth: 0, flex: 1 }}>
                                            <Link
                                                href={listing.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                underline="hover"
                                                sx={{ fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 0.5, maxWidth: "100%" }}
                                            >
                                                <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                    {listing.title || listing.sourceUrl}
                                                </Box>
                                                <OpenInNewRoundedIcon sx={{ fontSize: 15, flexShrink: 0 }} />
                                            </Link>
                                            <Typography variant="caption" component="div" sx={{ color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} dir="ltr">
                                                {listing.sourceUrl}
                                            </Typography>
                                            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75, mt: 0.5, alignItems: "center" }}>
                                                <Chip size="small" color={STATUS_COLOR[listing.status] || "default"} variant="outlined" label={tr(`statusShort.${listing.status}`, listing.status)} sx={{ height: 20 }} />
                                                {[price, listing.city, extra, listing.createdAt ? tr("added", "Added {{date}}", { date: new Date(listing.createdAt).toLocaleDateString(locale) }) : "", listing.clicks ? tr("clicks", "{{count}} opens", { count: listing.clicks }) : ""]
                                                    .filter(Boolean)
                                                    .map((text) => (
                                                        <Typography key={text} variant="caption" sx={{ color: "text.secondary" }}>
                                                            {text}
                                                        </Typography>
                                                    ))}
                                            </Stack>
                                        </Box>
                                        <Tooltip title={tr("deleteOne", "Delete this listing")}>
                                            <IconButton color="error" onClick={() => setConfirm([listing._id])} aria-label={tr("deleteOne", "Delete this listing")}>
                                                <DeleteOutlineRoundedIcon />
                                            </IconButton>
                                        </Tooltip>
                                    </Stack>
                                );
                            })}
                        </Stack>
                    )}

                    {pages > 1 && (
                        <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
                            <Pagination count={pages} page={Math.min(page, pages)} onChange={(_event, value) => setPage(value)} color="primary" shape="rounded" size="small" />
                        </Box>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose}>{tr("close", "Close")}</Button>
                </DialogActions>
            </Dialog>

            <Dialog open={Boolean(confirm)} onClose={() => !deleting && setConfirm(null)} maxWidth="xs" fullWidth>
                <DialogTitle>{tr("confirmTitle", "Delete {{count}} listings?", { count: confirm?.length || 0 })}</DialogTitle>
                <DialogContent>
                    <DialogContentText sx={{ mb: 1.5 }}>
                        {tr("confirmText", "They are removed from the application, even if they are still available on {{host}}. The website itself is not changed.", { host: hostname, count: confirm?.length || 0 })}
                    </DialogContentText>
                    <FormControlLabel
                        control={<Checkbox checked={remember} onChange={(event) => setRemember(event.target.checked)} />}
                        label={<Typography variant="body2">{tr("remember", "Do not collect them again", { count: confirm?.length || 0 })}</Typography>}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(null)} disabled={deleting}>
                        {tr("cancel", "Cancel")}
                    </Button>
                    <Button color="error" variant="contained" onClick={remove} disabled={deleting} startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : <DeleteOutlineRoundedIcon />}>
                        {tr("confirm", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
