// src/Apps/DailyWorker/ExternalProfiles/WorkerExternalProfilesPage.jsx
//
// Daily worker > Other websites (/daily-worker/external), like the vehicle
// "External listings" page:
//   - "Find a worker": live search on the websites (ExternalWorkerSearch)
//   - "All profiles": profiles collected by the administrators, with filters
//     (trade, city, website, rating) and pages.
// A card opens the profile on its website (the click is counted). Contact
// details are never copied: the visitor contacts the worker there.

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { Alert, Box, Button, CircularProgress, Pagination, Stack, Tab, Tabs, Typography } from "@mui/material";
import TravelExploreOutlinedIcon from "@mui/icons-material/TravelExploreOutlined";
import ManageSearchRoundedIcon from "@mui/icons-material/ManageSearchRounded";
import ViewModuleRoundedIcon from "@mui/icons-material/ViewModuleRounded";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageLayout from "../../../Components/Home/PageLayout";
import { FilterGrid, FilterPanel, FilterSearch, FilterSelect } from "../../../Components/ui/FilterKit";
import { cityName } from "../workerFormat";
import { langOf, useWorkerOptions } from "../workerOptions";
import ExternalWorkerSearch from "./ExternalWorkerSearch";
import ExternalProfileCard from "./ExternalProfileCard";
import { externalTradeLabel } from "./externalProfileFormat";
import { API, SORTS } from "./externalOptions";

const PER_PAGE = 12;
const FILTER_KEYS = ["q", "trade", "city", "source", "minRating", "sort"];

/** Filters of the "All profiles" tab, kept in the address (?tab=all&trade=plumber...). */
const filtersFromParams = (params) => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || ""]));

function AllProfiles() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const { options } = useWorkerOptions();
    const [params, setParams] = useSearchParams();
    const filters = useMemo(() => filtersFromParams(params), [params]);
    const page = Math.max(1, Number(params.get("page")) || 1);
    // The text search is applied on Enter / button, not on each key.
    const [text, setText] = useState(filters.q);

    const [data, setData] = useState({ listings: [], pagination: { total: 0, pages: 1 }, facets: { sources: [], trades: [], cities: [] } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
        (async () => {
            setLoading(true);
            setError("");
            try {
                const { data: body } = await axiosInstance.get(API, { params: { ...query, page, limit: PER_PAGE } });
                if (!cancelled) setData(body);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("workerExternal.list.loadFailed", "Could not load the profiles."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [filters, page, reloadKey, t]);

    const update = (changes) => {
        const next = { ...filters, ...changes };
        setParams({ tab: "all", ...Object.fromEntries(Object.entries(next).filter(([, value]) => value)) });
    };
    const clear = () => {
        setText("");
        setParams({ tab: "all" });
    };
    const activeCount = FILTER_KEYS.filter((key) => key !== "sort" && filters[key]).length;

    const open = (listing) => {
        // Counting must never stop the visitor.
        axiosInstance.post(`${API}/${listing._id}/click`).catch(() => {});
        window.open(listing.sourceUrl, "_blank", "noopener,noreferrer");
    };

    const { listings, pagination, facets } = data;
    const tradeChoices = (facets.trades || [])
        .map((value) => ({ value, label: externalTradeLabel(t, options, { trade: value }, lang) }))
        .sort((a, b) => a.label.localeCompare(b.label, lang));

    return (
        <>
            <FilterPanel title={t("workerExternal.list.filters", "Filter the profiles")} activeCount={activeCount} onClear={clear} clearLabel={t("workerExternal.list.clear", "Clear")}>
                <FilterSearch
                    value={text}
                    onChange={setText}
                    onSubmit={() => update({ q: text.trim() })}
                    submitLabel={t("workerExternal.list.searchButton", "Search")}
                    placeholder={t("workerExternal.list.searchPlaceholder", "Name, trade, city...")}
                />
                <FilterGrid>
                    <FilterSelect
                        label={t("workerExternal.search.trade", "Trade")}
                        value={filters.trade || "all"}
                        onChange={(value) => update({ trade: value === "all" ? "" : value })}
                        options={[{ value: "all", label: t("workerExternal.search.anyTrade", "Any trade") }, ...tradeChoices]}
                    />
                    <FilterSelect
                        label={t("externalSearch.city", "City")}
                        value={filters.city || "all"}
                        onChange={(value) => update({ city: value === "all" ? "" : value })}
                        options={[{ value: "all", label: t("externalSearch.allCities", "All cities") }, ...(facets.cities || []).map((value) => ({ value, label: cityName(value, lang) }))]}
                    />
                    <FilterSelect
                        label={t("workerExternal.list.website", "Website")}
                        value={filters.source || "all"}
                        onChange={(value) => update({ source: value === "all" ? "" : value })}
                        options={[
                            { value: "all", label: t("workerExternal.list.allWebsites", "All websites") },
                            ...(facets.sources || []).map((source) => ({ value: source.hostname, label: `${source.sourceName} (${source.count})` })),
                        ]}
                    />
                    <FilterSelect
                        label={t("workerExternal.list.rating", "Rating")}
                        value={filters.minRating || "all"}
                        onChange={(value) => update({ minRating: value === "all" ? "" : value })}
                        options={[
                            { value: "all", label: t("workerExternal.list.anyRating", "Any rating") },
                            ...["4", "3"].map((value) => ({ value, label: t("workerExternal.list.minRating", "{{value}}★ and more", { value }) })),
                        ]}
                    />
                    <FilterSelect
                        label={t("workerExternal.list.sort", "Sort by")}
                        value={filters.sort || "newest"}
                        onChange={(value) => update({ sort: value === "newest" ? "" : value })}
                        options={SORTS.map((value) => ({ value, label: t(`workerExternal.list.sorts.${value}`, value) }))}
                    />
                </FilterGrid>
            </FilterPanel>

            {error && (
                <Alert
                    severity="error"
                    sx={{ mb: 3 }}
                    action={
                        <Button color="inherit" size="small" onClick={() => setReloadKey((key) => key + 1)}>
                            {t("workerExternal.list.retry", "Retry")}
                        </Button>
                    }
                >
                    {error}
                </Alert>
            )}

            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 2.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 750 }}>
                    {activeCount ? t("workerExternal.list.filtered", "Matching profiles") : t("workerExternal.list.title", "Profiles from other websites")}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("workerExternal.list.count", "{{count}} profiles", { count: pagination.total || 0 })}
                </Typography>
            </Stack>

            {loading ? (
                <Stack spacing={2} sx={{ alignItems: "center", py: 10 }}>
                    <CircularProgress />
                </Stack>
            ) : listings.length === 0 ? (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2, border: "1px dashed", borderColor: "divider", borderRadius: "16px" }}>
                    <EngineeringOutlinedIcon sx={{ fontSize: 48, color: "text.disabled" }} />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {t("workerExternal.list.emptyTitle", "No profile yet")}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {activeCount
                            ? t("workerExternal.list.emptyFiltered", "Try other filters, or search the websites now in “Find a worker”.")
                            : t("workerExternal.list.empty", "Search the websites now in “Find a worker”.")}
                    </Typography>
                    {activeCount > 0 && (
                        <Button variant="outlined" onClick={clear} sx={{ textTransform: "none", mt: 1 }}>
                            {t("workerExternal.list.clear", "Clear")}
                        </Button>
                    )}
                </Stack>
            ) : (
                <>
                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
                            gap: { xs: 2, sm: 2.5, md: 3 },
                            "& > *": { minWidth: 0 },
                        }}
                    >
                        {listings.map((listing) => (
                            <ExternalProfileCard key={listing._id} listing={listing} options={options} onOpen={open} />
                        ))}
                    </Box>

                    {pagination.pages > 1 && (
                        <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
                            <Pagination
                                count={pagination.pages}
                                page={Math.min(page, pagination.pages)}
                                onChange={(_event, value) => {
                                    const next = new URLSearchParams(params);
                                    next.set("page", String(value));
                                    setParams(next);
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                color="primary"
                                shape="rounded"
                            />
                        </Box>
                    )}
                </>
            )}
        </>
    );
}

export default function WorkerExternalProfilesPage() {
    const { t } = useTranslation();
    const [params, setParams] = useSearchParams();
    const tab = params.get("tab") === "search" ? "search" : "all";

    return (
        <PageLayout
            icon={<TravelExploreOutlinedIcon />}
            title={t("workerExternal.title", "Other websites")}
            subtitle={t("workerExternal.subtitle", "Workers and artisans published on other Moroccan websites. A card opens the profile on its website, where you contact the worker.")}
        >
            <Box sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}>
                <Tabs
                    value={tab}
                    onChange={(_event, value) => setParams(value === "search" ? { tab: "search" } : {})}
                    variant="scrollable"
                    allowScrollButtonsMobile
                    sx={{ "& .MuiTab-root": { minHeight: 52, textTransform: "none", fontWeight: 600, fontSize: { xs: 13, sm: 15 } } }}
                >
                    <Tab value="all" icon={<ViewModuleRoundedIcon />} iconPosition="start" label={t("workerExternal.allTab", "All profiles")} />
                    <Tab value="search" icon={<ManageSearchRoundedIcon />} iconPosition="start" label={t("workerExternal.searchTab", "Find a worker")} />
                </Tabs>
            </Box>

            {tab === "search" ? <ExternalWorkerSearch /> : <AllProfiles key="all" />}
        </PageLayout>
    );
}
