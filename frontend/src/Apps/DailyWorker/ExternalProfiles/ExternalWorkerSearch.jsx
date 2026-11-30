// src/Apps/DailyWorker/ExternalProfiles/ExternalWorkerSearch.jsx
//
// "Find a worker on other websites" (logged-in users), like the vehicle
// external search. The user picks a trade, a city, optional words (a name,
// a specialty) and, optionally, websites to search only / to leave out. The
// websites are searched NOW (their own results pages, or the search engine
// for those that cannot be read): up to 200 profiles are shown and a card
// opens the profile on its website. Websites whose robots.txt forbids
// visiting them are skipped. Under the results, what happened on each
// website. The search is kept in the address (?trade=...), so coming back
// from a website shows the same results.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Autocomplete,
    Box,
    Button,
    Chip,
    CircularProgress,
    Grid,
    Pagination,
    Paper,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import ManageSearchRoundedIcon from "@mui/icons-material/ManageSearchRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";
import BlockRoundedIcon from "@mui/icons-material/BlockRounded";

import axiosInstance from "../../../api/axiosInstance";
import cities from "../../../data/moroccanCities";
import { labelOf, langOf, tradeFilter, useWorkerOptions } from "../workerOptions";
import ExternalProfileCard from "./ExternalProfileCard";
import { API } from "./externalOptions";

const PER_PAGE = 24;

// "all": every city. Always sent, so the fields show their choice.
const ALL = "all";
const EMPTY_FORM = { city: ALL, trade: "", q: "", sites: [], siteMode: "include" };

/** Address (?city=..&sites=a,b) <-> form */
function formFromParams(params) {
    return {
        city: params.get("city") || ALL,
        trade: params.get("trade") || "",
        q: params.get("q") || "",
        sites: (params.get("sites") || "").split(",").filter(Boolean),
        siteMode: params.get("siteMode") === "exclude" ? "exclude" : "include",
    };
}

function paramsFromForm(form) {
    const params = { tab: "search", city: form.city || ALL };
    if (form.trade) params.trade = form.trade;
    if (form.q.trim()) params.q = form.q.trim();
    if (form.sites.length) {
        params.sites = form.sites.join(",");
        params.siteMode = form.siteMode;
    }
    return params;
}

const sectionTitleSx = { fontWeight: 700, fontSize: 13, color: "text.secondary", mb: 1 };

export default function ExternalWorkerSearch() {
    const { t, i18n } = useTranslation();
    const isArabic = String(i18n.language).startsWith("ar");
    const lang = langOf(i18n);
    const { options } = useWorkerOptions();
    const [params, setParams] = useSearchParams();

    const [form, setForm] = useState(() => formFromParams(params));
    const [websites, setWebsites] = useState([]);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [page, setPage] = useState(1);

    // A search was made when the address has a city (a city or "all").
    const searchKey = params.get("city") ? params.toString() : "";

    // Websites of the picker.
    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`${API}/search/websites`)
            .then(({ data }) => !cancelled && setWebsites(data.websites || []))
            .catch(() => !cancelled && setWebsites([]));
        return () => {
            cancelled = true;
        };
    }, []);

    // Run the search written in the address.
    useEffect(() => {
        if (!searchKey) return undefined;
        let cancelled = false;
        const query = Object.fromEntries(new URLSearchParams(searchKey));
        delete query.tab;

        (async () => {
            setLoading(true);
            setError("");
            try {
                const { data } = await axiosInstance.get(`${API}/search`, { params: query });
                if (!cancelled) {
                    setResult(data);
                    setPage(1);
                }
            } catch (requestError) {
                if (!cancelled) {
                    setResult(null);
                    setError(requestError.response?.data?.message || t("externalSearch.errors.failed", "The search failed. Please try again."));
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [searchKey, t]);

    const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));

    const submit = (event) => {
        event.preventDefault();
        setParams(paramsFromForm(form));
    };

    const reset = () => {
        setForm(EMPTY_FORM);
        setResult(null);
        setError("");
        setParams({ tab: "search" });
    };

    const allCitiesOption = useMemo(() => ({ en: ALL, ar: ALL }), []);
    const cityOptions = useMemo(
        () => [
            allCitiesOption,
            ...[...cities].sort((a, b) => (isArabic ? (a.ar || a.en).localeCompare(b.ar || b.en, "ar") : a.en.localeCompare(b.en))),
        ],
        [isArabic, allCitiesOption],
    );
    const cityLabel = useCallback(
        (city) => (city.en === ALL ? t("externalSearch.allCities", "All cities") : isArabic ? city.ar || city.en : city.en),
        [isArabic, t],
    );
    const selectedCity = form.city === ALL ? allCitiesOption : cities.find((city) => city.en === form.city) || allCitiesOption;

    const websiteByHost = useMemo(() => new Map(websites.map((website) => [website.hostname, website])), [websites]);
    const websiteName = (hostname) => websiteByHost.get(hostname)?.sourceName || hostname;

    const listings = useMemo(() => result?.listings || [], [result]);
    const totalPages = Math.max(1, Math.ceil(listings.length / PER_PAGE));
    const shown = listings.slice((page - 1) * PER_PAGE, page * PER_PAGE);

    // What happened on each website: found first, then the others.
    const STATUS_ORDER = { ok: 0, "no-results": 1, "trade-not-listed": 2, "not-supported": 3, failed: 4, blocked: 5 };
    const siteReports = useMemo(
        () => [...(result?.sites || [])].sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || b.count - a.count),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [result],
    );
    const shownPerSite = useMemo(() => {
        const counts = new Map();
        for (const listing of listings) counts.set(listing.sourceDomain, (counts.get(listing.sourceDomain) || 0) + 1);
        return counts;
    }, [listings]);
    const reportLabel = (report) => {
        switch (report.status) {
            case "ok":
                return `${report.sourceName} · ${shownPerSite.get(report.hostname) || 0}`;
            case "blocked":
                return `${report.sourceName} · ${t("externalSearch.status.blocked", "robots.txt")}`;
            case "trade-not-listed":
                return `${report.sourceName} · ${t("workerExternal.search.tradeNotListedShort", "not this trade")}`;
            case "not-supported":
                return `${report.sourceName} · ${t("externalSearch.status.notSupported", "cannot be searched")}`;
            case "failed":
                return `${report.sourceName} · ${t("externalSearch.status.failed", "did not answer")}`;
            default:
                return `${report.sourceName} · 0`;
        }
    };
    const reportHelp = (report) =>
        ({
            ok: report.method.includes("engine")
                ? t("externalSearch.statusHelp.engine", "Found through the search engine")
                : t("externalSearch.statusHelp.live", "Read now on the website's results page"),
            "no-results": t("externalSearch.statusHelp.noResults", "Searched, nothing matching"),
            blocked: t("externalSearch.statusHelp.blocked", "Skipped: its robots.txt does not allow visiting it"),
            "trade-not-listed": t("workerExternal.search.tradeNotListed", "This website has no page for this trade"),
            "not-supported": t("externalSearch.statusHelp.notSupported", "Its pages cannot be read automatically and the search engine is not set up"),
            failed: t("externalSearch.statusHelp.failed", "The website did not answer in time"),
        })[report.status] || "";
    const REPORT_COLORS = { ok: "success", "no-results": "default", blocked: "default", "trade-not-listed": "default", "not-supported": "warning", failed: "error" };

    const siteReportBox = siteReports.length > 0 && (
        <Box sx={{ mb: 3 }}>
            <Typography sx={sectionTitleSx}>{t("externalSearch.websitesSearched", "Websites searched")}</Typography>
            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75 }}>
                {siteReports.map((report) => (
                    <Tooltip key={report.hostname} title={reportHelp(report)} arrow>
                        <Chip
                            size="small"
                            color={REPORT_COLORS[report.status] || "default"}
                            variant={report.status === "ok" ? "filled" : "outlined"}
                            icon={report.status === "blocked" ? <BlockRoundedIcon /> : report.method.includes("engine") ? <TravelExploreRoundedIcon /> : <LanguageRoundedIcon />}
                            label={reportLabel(report)}
                        />
                    </Tooltip>
                ))}
            </Stack>
        </Box>
    );

    // Trade picker: every trade of the list, grouped.
    const tradeOptions = useMemo(() => {
        if (!options) return [];
        const groups = new Map((options.groups || []).map((group) => [group.id, labelOf(group, lang)]));
        return (options.trades || []).map((trade) => ({ id: trade.id, label: labelOf(trade, lang), group: groups.get(trade.group) || "" }));
    }, [options, lang]);
    const tradeValue = tradeOptions.find((option) => option.id === form.trade) || null;

    const openListing = (listing) => {
        // Nothing is stored for live results: the profile opens on its website.
        window.open(listing.sourceUrl, "_blank", "noopener,noreferrer");
    };

    return (
        <Box>
            {/* Form */}
            <Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "16px", mb: 3 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2.5 }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: "12px", display: "grid", placeItems: "center", color: "primary.main", bgcolor: "rgba(37,99,235,.08)" }}>
                        <ManageSearchRoundedIcon />
                    </Box>
                    <Box>
                        <Typography sx={{ fontWeight: 800, fontSize: 17 }}>{t("workerExternal.search.title", "Find a worker on other websites")}</Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("workerExternal.search.subtitle", "We look through Moroccan worker websites (Mo9ef, Khadamat Services, 7rafti...) and show up to 200 matching profiles.")}
                        </Typography>
                    </Box>
                </Stack>

                <Grid container spacing={2}>
                    <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                        <Autocomplete
                            options={cityOptions}
                            value={selectedCity}
                            onChange={(_event, value) => set("city", value?.en || ALL)}
                            disableClearable
                            getOptionLabel={cityLabel}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(inputProps) => (
                                <TextField {...inputProps} label={t("externalSearch.city", "City")} helperText=" " />
                            )}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                        <Autocomplete
                            options={tradeOptions}
                            filterOptions={tradeFilter(options)}
                            groupBy={(option) => option.group}
                            value={tradeValue}
                            onChange={(_event, option) => set("trade", option?.id || "")}
                            getOptionLabel={(option) => option.label}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            renderInput={(inputProps) => (
                                <TextField {...inputProps} label={t("workerExternal.search.trade", "Trade")} placeholder={t("workerExternal.search.anyTrade", "Any trade")} helperText=" " />
                            )}
                        />
                    </Grid>
                    <Grid size={{ xs: 12, sm: 12, md: 4 }}>
                        <TextField
                            fullWidth
                            label={t("workerExternal.search.words", "Words (optional)")}
                            placeholder={t("workerExternal.search.wordsPlaceholder", "Name, specialty… e.g. zellige")}
                            value={form.q}
                            onChange={(event) => set("q", event.target.value.slice(0, 60))}
                            helperText=" "
                        />
                    </Grid>

                    {/* Websites */}
                    <Grid size={12}>
                        <Typography sx={sectionTitleSx}>{t("externalSearch.websites", "Websites (optional)")}</Typography>
                        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ alignItems: { md: "flex-start" } }}>
                            <ToggleButtonGroup
                                exclusive
                                size="small"
                                color="primary"
                                value={form.siteMode}
                                onChange={(_event, value) => value && set("siteMode", value)}
                                sx={{ flexShrink: 0, "& .MuiToggleButton-root": { textTransform: "none", fontWeight: 600, px: 1.75, py: 1 } }}
                            >
                                <ToggleButton value="include">{t("externalSearch.onlyThese", "Only these websites")}</ToggleButton>
                                <ToggleButton value="exclude">{t("externalSearch.excludeThese", "All except these")}</ToggleButton>
                            </ToggleButtonGroup>
                            <Autocomplete
                                multiple
                                freeSolo
                                fullWidth
                                size="small"
                                options={websites.map((website) => website.hostname)}
                                value={form.sites}
                                onChange={(_event, value) =>
                                    set(
                                        "sites",
                                        [...new Set(value.map((item) => String(item).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "")).filter(Boolean))],
                                    )
                                }
                                getOptionDisabled={(hostname) => Boolean(websiteByHost.get(hostname)?.blocked)}
                                renderOption={(props, hostname) => {
                                    const { key, ...rest } = props;
                                    const website = websiteByHost.get(hostname);
                                    return (
                                        <Box component="li" key={key} {...rest} sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                                            <LanguageRoundedIcon sx={{ fontSize: 18, color: "text.secondary" }} />
                                            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                    {website?.sourceName || hostname}
                                                </Typography>
                                                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                    {hostname}
                                                </Typography>
                                            </Box>
                                            {website?.blocked ? (
                                                <Chip size="small" icon={<BlockRoundedIcon />} label={t("externalSearch.robotsBlocked", "Not allowed (robots.txt)")} />
                                            ) : (
                                                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                    {website?.searchMethod === "website"
                                                        ? t("externalSearch.method.website", "Searched on the website")
                                                        : website?.searchMethod === "search-engine"
                                                          ? t("externalSearch.method.engine", "Via search engine")
                                                          : t("externalSearch.method.none", "Cannot be searched")}
                                                </Typography>
                                            )}
                                        </Box>
                                    );
                                }}
                                renderValue={(value, getItemProps) =>
                                    value.map((hostname, index) => {
                                        const { key, ...itemProps } = getItemProps({ index });
                                        const known = websiteByHost.has(hostname);
                                        return (
                                            <Chip
                                                key={key}
                                                size="small"
                                                label={websiteName(hostname)}
                                                color={known ? (form.siteMode === "exclude" ? "default" : "primary") : "warning"}
                                                variant={known ? "filled" : "outlined"}
                                                {...itemProps}
                                            />
                                        );
                                    })
                                }
                                renderInput={(inputProps) => (
                                    <TextField
                                        {...inputProps}
                                        placeholder={form.sites.length ? "" : t("workerExternal.search.websitesPlaceholder", "Type or pick a website, e.g. mo9ef.ma")}
                                        helperText={
                                            form.siteMode === "include"
                                                ? t("externalSearch.includeHelp", "Empty: every website is searched.")
                                                : t("externalSearch.excludeHelp", "These websites will be left out.")
                                        }
                                    />
                                )}
                            />
                        </Stack>
                    </Grid>
                </Grid>

                <Stack direction="row" spacing={1.5} sx={{ justifyContent: "flex-end", mt: 2 }}>
                    <Button type="button" onClick={reset} startIcon={<RestartAltRoundedIcon />} sx={{ textTransform: "none", fontWeight: 600 }}>
                        {t("externalSearch.reset", "Reset")}
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={loading}
                        startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <SearchRoundedIcon />}
                        sx={{ textTransform: "none", fontWeight: 700, px: 3 }}
                    >
                        {t("externalSearch.search", "Search")}
                    </Button>
                </Stack>
            </Paper>

            {/* Messages */}
            {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
            )}
            {result?.unknownSites?.length > 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    {t("externalSearch.unknownSites", "Not in our list of websites, ignored: {{sites}}", { sites: result.unknownSites.join(", ") })}
                </Alert>
            )}
            {/* Results */}
            {loading ? (
                <Stack spacing={2} sx={{ alignItems: "center", py: 8 }}>
                    <CircularProgress />
                    <Typography sx={{ color: "text.secondary", fontWeight: 600 }}>
                        {t("externalSearch.searching", "Searching {{count}} websites now...", { count: websites.filter((website) => !website.blocked).length || 9 })}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {t("externalSearch.searchingHelp", "Each website is opened live: this takes 20 to 40 seconds.")}
                    </Typography>
                </Stack>
            ) : !result ? (
                !error && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 6, color: "text.secondary" }}>
                        <EngineeringOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{t("externalSearch.start", "Fill in what you are looking for and search")}</Typography>
                        <Typography variant="body2">
                            {t("workerExternal.search.startHelp", "{{count}} Moroccan websites are searched live: Mo9ef, Khadamat Services, 7rafti...", { count: websites.filter((website) => !website.blocked).length || 9 })}
                        </Typography>
                    </Stack>
                )
            ) : listings.length === 0 ? (
                <>
                {siteReportBox}
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 6, px: 2, border: "1px dashed", borderColor: "divider", borderRadius: "16px" }}>
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {t("workerExternal.search.emptyTitle", "No worker found")}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {t("workerExternal.search.emptyHelp", "Try another trade, all cities, or fewer words.")}
                    </Typography>
                </Stack>
                </>
            ) : (
                <>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1.5 }}>
                        <Typography variant="h6" sx={{ fontWeight: 750 }}>
                            {t("workerExternal.search.found", "{{count}} profiles found", { count: listings.length })}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("externalSearch.searchedOn", "on {{count}} websites", { count: new Set(listings.map((listing) => listing.sourceDomain)).size })}
                        </Typography>
                    </Stack>
                    {siteReportBox}

                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
                            gap: { xs: 2, sm: 2.5, md: 3 },
                            "& > *": { minWidth: 0 },
                        }}
                    >
                        {shown.map((listing) => (
                            <ExternalProfileCard key={listing._id} listing={listing} options={options} onOpen={openListing} showMatch />
                        ))}
                    </Box>

                    {totalPages > 1 && (
                        <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={(_event, value) => {
                                    setPage(value);
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                color="primary"
                                shape="rounded"
                            />
                        </Box>
                    )}
                </>
            )}
        </Box>
    );
}
