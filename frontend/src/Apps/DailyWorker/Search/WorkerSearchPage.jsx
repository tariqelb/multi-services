// src/Apps/DailyWorker/Search/WorkerSearchPage.jsx
//
// /daily-worker/search — one search for the Daily worker service (same design
// and behaviour as the property and vehicle search pages):
//   workers, material for sale / rent, wanted ads
//   criteria  -> kept in the address (shareable, back button works)
//   results   -> numbered cards
//   map       -> workers with a workshop or an area (same numbers)

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Pagination, Stack, TextField, Typography } from "@mui/material";
import ManageSearchRoundedIcon from "@mui/icons-material/ManageSearchRounded";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import AddShoppingCartRoundedIcon from "@mui/icons-material/AddShoppingCartRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterField, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import SearchResultsMap from "../../../Components/Search/SearchResultsMap";
import moroccanCities from "../../../data/moroccanCities";
import { labelOf, langOf, tradeFilter, useWorkerOptions } from "../workerOptions";
import { cityName } from "../workerFormat";
import { useMaterialOptions } from "../Materials/materialFormat";
import WorkerSearchResultCard from "./WorkerSearchResultCard";
import { KIND_COLORS, SEARCH_KINDS, useWorkerSearchFormat } from "./workerSearchFormat";

const PAGE_SIZE = 12;

const EMPTY = { services: [], q: "", city: "", trade: "", available: "", category: "", mode: "", maxPrice: "", sort: "mixed" };
const FIELDS = Object.keys(EMPTY);

function criteriaFromParams(params) {
    const criteria = { ...EMPTY };
    FIELDS.forEach((field) => {
        const value = params.get(field);
        if (value === null) return;
        criteria[field] = field === "services" ? value.split(",").filter((kind) => SEARCH_KINDS.includes(kind)) : value;
    });
    return criteria;
}

function paramsFromCriteria(criteria, page = 1) {
    const params = new URLSearchParams();
    FIELDS.forEach((field) => {
        const value = field === "services" ? criteria.services.join(",") : String(criteria[field] ?? "");
        if (value && value !== EMPTY[field]) params.set(field, value);
    });
    if (page > 1) params.set("page", String(page));
    return params;
}

const countActive = (criteria) =>
    [criteria.services.length > 0, criteria.q, criteria.city, criteria.trade, criteria.available, criteria.category, criteria.mode, criteria.maxPrice].filter(Boolean).length;

/** Which fields are useful for the chosen kinds. */
function possibleKinds(criteria) {
    const chosen = criteria.services.length ? criteria.services : SEARCH_KINDS;
    return { workers: chosen.includes("worker"), market: chosen.includes("material") || chosen.includes("wanted") };
}

export default function WorkerSearchPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const { options } = useWorkerOptions();
    const { options: materialOptions } = useMaterialOptions();
    const format = useWorkerSearchFormat();

    const queryString = params.toString();
    const applied = useMemo(() => criteriaFromParams(new URLSearchParams(queryString)), [queryString]);
    const page = Math.max(1, Number(params.get("page")) || 1);

    // Back / forward: the form follows the address.
    const [draft, setDraft] = useState(applied);
    const [draftSource, setDraftSource] = useState(applied);
    if (draftSource !== applied) {
        setDraftSource(applied);
        setDraft(applied);
    }

    const [data, setData] = useState({ results: [], pagination: { total: 0, totalPages: 1 }, counts: {} });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeId, setActiveId] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const resultsTopRef = useRef(null);
    const mapSectionRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setError("");
                const query = Object.fromEntries(paramsFromCriteria(applied, page));
                const response = await axiosInstance.get("/workers/search", { params: { ...query, page, limit: PAGE_SIZE } });
                if (!cancelled) {
                    setData(response.data);
                    setSelectedId(null);
                    setActiveId(null);
                }
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("workersApp.search.failed", "Search failed. Please try again."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [applied, page, t]);

    const edit = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
    const runSearch = (criteria = draft) => setParams(paramsFromCriteria(criteria, 1));
    const reset = () => {
        setDraft(EMPTY);
        setParams(new URLSearchParams());
    };
    const changeServices = (services) => {
        const next = { ...draft, services };
        setDraft(next);
        runSearch(next);
    };
    const changeSort = (sort) => {
        setDraft((current) => ({ ...current, sort }));
        setParams(paramsFromCriteria({ ...applied, sort }, 1));
    };
    const changePage = (_event, value) => {
        setParams(paramsFromCriteria(applied, value));
        resultsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    // Trade picker: every trade, grouped.
    const tradeOptions = useMemo(() => {
        if (!options) return [];
        const groups = new Map((options.groups || []).map((group) => [group.id, labelOf(group, lang)]));
        return (options.trades || []).map((trade) => ({ id: trade.id, label: labelOf(trade, lang), group: groups.get(trade.group) || "" }));
    }, [options, lang]);
    const tradeValue = tradeOptions.find((option) => option.id === draft.trade) || null;
    const cityOption = moroccanCities.find((city) => city.en === draft.city) || null;
    const categoryOptions = [
        { value: "", label: t("workersApp.materials.filters.allCategories", "All categories") },
        ...(materialOptions?.categories || []).map((category) => ({ value: category.id, label: category.labels?.[lang] || category.labels?.en || category.id })),
    ];
    const kinds = possibleKinds(draft);

    const { results = [], pagination = {}, counts = {} } = data;
    const total = pagination.total || 0;
    const kindChips = SEARCH_KINDS.map((kind) => [kind, counts[kind]]).filter(([, count]) => count > 0);
    const located = results.some((result) => result.location);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, flex: 1, bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            <PageHeader
                icon={<ManageSearchRoundedIcon />}
                title={t("workersApp.search.title", "Search the Daily worker service")}
                subtitle={t("workersApp.search.subtitle", "Workers, material for sale or rent and wanted ads: one search, workers on the map.")}
            />

            <FilterPanel title={t("workersApp.search.panel", "What are you looking for?")} activeCount={countActive(applied)} onClear={reset} clearLabel={t("workersApp.filters.clear", "Clear")}>
                <FilterChips
                    multiple
                    options={SEARCH_KINDS.map((kind) => ({ value: kind, label: t(`workersApp.search.kinds.${kind}`, kind) }))}
                    value={draft.services}
                    onChange={changeServices}
                />

                <FilterSearch
                    value={draft.q}
                    onChange={(value) => edit("q", value)}
                    onSubmit={() => runSearch()}
                    submitLabel={t("workersApp.filters.search", "Search")}
                    placeholder={t("workersApp.search.placeholder", "Trade, name, material… e.g. plombier, zellige, échafaudage")}
                    inputProps={{ maxLength: 80 }}
                />

                <FilterGrid min={190}>
                    <Autocomplete
                        size="small"
                        options={moroccanCities}
                        value={cityOption}
                        onChange={(_, option) => edit("city", option?.en || "")}
                        getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                        isOptionEqualToValue={(option, value) => option.en === value.en}
                        renderInput={(props) => <TextField {...props} label={t("workersApp.filters.city", "City")} sx={filterFieldSx} />}
                    />
                    {kinds.workers && (
                        <Autocomplete
                            size="small"
                            options={tradeOptions}
                            filterOptions={tradeFilter(options)}
                            groupBy={(option) => option.group}
                            value={tradeValue}
                            onChange={(_, option) => edit("trade", option?.id || "")}
                            getOptionLabel={(option) => option.label}
                            isOptionEqualToValue={(option, value) => option.id === value.id}
                            renderInput={(props) => <TextField {...props} label={t("workersApp.search.trade", "Trade (workers)")} sx={filterFieldSx} />}
                        />
                    )}
                    {kinds.market && (
                        <FilterSelect
                            label={t("workersApp.search.category", "Material category")}
                            value={draft.category}
                            onChange={(value) => edit("category", value)}
                            options={categoryOptions}
                        />
                    )}
                    {kinds.market && (
                        <FilterSelect
                            label={t("workersApp.search.mode", "Sale or rent")}
                            value={draft.mode}
                            onChange={(value) => edit("mode", value)}
                            options={[
                                { value: "", label: t("workersApp.filters.any", "Any") },
                                { value: "sale", label: t("workersApp.search.modeSale", "Sale / to buy") },
                                { value: "rent", label: t("workersApp.search.modeRent", "Rent") },
                            ]}
                        />
                    )}
                    <FilterField type="number" label={t("workersApp.filters.maxPrice", "Max price (MAD)")} value={draft.maxPrice} onChange={(value) => edit("maxPrice", value)} />
                </FilterGrid>

                {kinds.workers && (
                    <FilterChips
                        multiple
                        options={[{ value: "available", label: t("workersApp.filters.available", "Available now") }]}
                        value={draft.available ? ["available"] : []}
                        onChange={(values) => {
                            const next = { ...draft, available: values.includes("available") ? "true" : "" };
                            setDraft(next);
                            runSearch(next);
                        }}
                    />
                )}

                <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
                    <Button variant="contained" onClick={() => runSearch()}>
                        {t("workersApp.filters.apply", "Show results")}
                    </Button>
                </Stack>
            </FilterPanel>

            {/* Results header */}
            <Stack
                ref={resultsTopRef}
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ mt: 3, mb: 2, alignItems: { sm: "center" }, justifyContent: "space-between", scrollMarginTop: 80 }}
            >
                <Box>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {loading && !total ? t("workersApp.search.searching", "Searching...") : t("workersApp.search.count", "{{count}} result(s)", { count: total })}
                    </Typography>
                    {kindChips.length > 1 && (
                        <Stack direction="row" spacing={0.75} sx={{ mt: 0.75, flexWrap: "wrap", rowGap: 0.75 }}>
                            {kindChips.map(([kind, count]) => (
                                <Chip
                                    key={kind}
                                    size="small"
                                    label={`${t(`workersApp.search.kinds.${kind}`, kind)} · ${count}`}
                                    sx={{ bgcolor: `${KIND_COLORS[kind]}14`, color: KIND_COLORS[kind], fontWeight: 700 }}
                                />
                            ))}
                        </Stack>
                    )}
                </Box>

                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    {located && (
                        <Button
                            variant="outlined"
                            startIcon={<MapOutlinedIcon />}
                            onClick={() => mapSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
                            sx={{ textTransform: "none", fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, height: 40 }}
                        >
                            {t("workersApp.search.mapJump", "Map")}
                        </Button>
                    )}
                    <Box sx={{ minWidth: 180, flex: 1 }}>
                        <FilterSelect
                            label={t("workersApp.sort.label", "Sort by")}
                            value={applied.sort}
                            onChange={changeSort}
                            options={[
                                { value: "mixed", label: t("workersApp.search.sortMixed", "Mixed: all types") },
                                { value: "newest", label: t("workersApp.sort.newest", "Newest") },
                                { value: "priceAsc", label: t("workersApp.sort.priceAsc", "Price: low to high") },
                                { value: "priceDesc", label: t("workersApp.sort.priceDesc", "Price: high to low") },
                            ]}
                        />
                    </Box>
                </Stack>
            </Stack>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {loading && !results.length ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                    <CircularProgress />
                </Box>
            ) : !results.length && !error ? (
                <Stack spacing={1} sx={{ alignItems: "center", py: 8, color: "text.secondary", textAlign: "center" }}>
                    <SearchOffRoundedIcon sx={{ fontSize: 48 }} />
                    <Typography sx={{ fontWeight: 700, color: "text.primary" }}>{t("workersApp.search.emptyTitle", "Nothing matches these criteria")}</Typography>
                    <Typography variant="body2">{t("workersApp.search.emptyText", "Try another city or trade, a higher price or fewer criteria. You can also post what you need:")}</Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ pt: 1 }}>
                        <Button variant="contained" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/daily-worker/jobs/new")}>
                            {t("workersApp.sidebar.postJob", "Post a job")}
                        </Button>
                        <Button variant="outlined" startIcon={<AddShoppingCartRoundedIcon />} onClick={() => navigate("/daily-worker/materials/wanted/new")}>
                            {t("workersApp.sidebar.wantMaterial", "Look for material")}
                        </Button>
                    </Stack>
                </Stack>
            ) : (
                <>
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))", xl: "repeat(4, minmax(0, 1fr))" },
                            gap: 2,
                            opacity: loading ? 0.55 : 1,
                            transition: "opacity .2s",
                        }}
                    >
                        {results.map((result, position) => (
                            <WorkerSearchResultCard
                                key={`${result.kind}-${result.id}`}
                                result={result}
                                index={position + 1}
                                format={format}
                                active={activeId === result.id || selectedId === result.id}
                                onHover={setActiveId}
                                onOpen={(item) => navigate(item.link)}
                            />
                        ))}
                    </Box>

                    {pagination.totalPages > 1 && (
                        <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
                            <Pagination color="primary" page={page} count={pagination.totalPages} onChange={changePage} />
                        </Box>
                    )}

                    {/* Workers of this page on the map (material and wanted ads have no public place) */}
                    {located && (
                        <>
                            <Stack ref={mapSectionRef} direction="row" spacing={1} sx={{ alignItems: "center", mt: 4, mb: 1.5, scrollMarginTop: 80 }}>
                                <MapOutlinedIcon color="primary" />
                                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                                    {applied.city
                                        ? t("workersApp.search.mapTitleCity", "Workers on the map: {{city}}", { city: cityName(applied.city, lang) })
                                        : t("workersApp.search.mapTitle", "Workers on the map")}
                                </Typography>
                            </Stack>
                            <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                                {t("workersApp.search.mapHelp", "Workshops are shown at their place, other workers in their area only. Hover a number to preview, click it for details.")}
                            </Typography>
                            <SearchResultsMap
                                results={results}
                                city={applied.city}
                                activeId={activeId}
                                onActiveChange={setActiveId}
                                selectedId={selectedId}
                                onSelect={setSelectedId}
                                format={format}
                            />
                        </>
                    )}
                </>
            )}
        </Box>
    );
}
