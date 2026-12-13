// src/Apps/Companies/List/CompaniesPage.jsx
//
// /services-companies — the directory: banner (the map, publish my company),
// categories, then the list with filters kept in the address
// (?q=website&city=Agadir&category=itWeb&verified=true). The search looks in
// the names, services and specialities of the companies.
// /services-companies/saved: my saved companies.
// API: GET /api/company/companies

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, Pagination, Skeleton, Stack, TextField, Typography } from "@mui/material";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import CompanyCard from "../Components/CompanyCard";
import { CATEGORIES, COLOR, KINDS, LANGUAGES, categoryLabel, kindLabel, langOf, languageLabel } from "../companyFormat";

const PAGE_SIZE = 12;
const KEYS = ["q", "city", "category", "kind", "language", "verified", "openNow", "onMap", "sort", "page"];
const read = (params) => Object.fromEntries(KEYS.map((key) => [key, params.get(key) || ""]));

function Banner() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Box sx={{ background: `linear-gradient(135deg, #2E1065 0%, ${COLOR} 60%, #A78BFA 120%)`, color: "#fff", px: { xs: 2, md: 4 }, py: { xs: 3.5, md: 5 } }}>
            <Box sx={{ maxWidth: 1200, mx: "auto" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1, opacity: 0.9 }}>
                    <BusinessCenterRoundedIcon />
                    <Typography sx={{ fontWeight: 700 }}>{t("companyApp.banner.badge", "Services & Companies")}</Typography>
                </Stack>
                <Typography component="h1" sx={{ fontWeight: 900, fontSize: { xs: "1.7rem", md: "2.4rem" }, lineHeight: 1.2, maxWidth: 720 }}>
                    {t("companyApp.banner.title", "Find the right company or agency near you")}
                </Typography>
                <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,.85)", maxWidth: 640 }}>
                    {t("companyApp.banner.text", "Search by name or service, on the list or on the map. See their services, prices, work, address and hours, then contact them directly.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mt: 2.5 }}>
                    <Button variant="contained" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate("/services-companies/map")} sx={{ bgcolor: "#fff", color: "#4C1D95", fontWeight: 800, "&:hover": { bgcolor: "#EDE9FE" } }}>
                        {t("companyApp.banner.mapSearch", "Search on the map")}
                    </Button>
                    <Button startIcon={<AddBusinessRoundedIcon />} onClick={() => navigate("/services-companies/publish")} sx={{ color: "#fff", fontWeight: 700, "&:hover": { bgcolor: "rgba(255,255,255,.08)" } }}>
                        {t("companyApp.banner.publish", "Publish my company")}
                    </Button>
                </Stack>
            </Box>
        </Box>
    );
}

export default function CompaniesPage({ savedOnly = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const queryString = params.toString();
    const applied = read(params);
    const page = Math.max(1, Number(params.get("page")) || 1);

    const [q, setQ] = useState(applied.q);
    const [qSource, setQSource] = useState(applied.q);
    if (qSource !== applied.q) {
        setQSource(applied.q);
        setQ(applied.q);
    }
    const [data, setData] = useState({ companies: [], pagination: { total: 0, totalPages: 1 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const listRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setError("");
                const query = Object.fromEntries(new URLSearchParams(queryString));
                const response = await axiosInstance.get("/company/companies", { params: { ...query, saved: savedOnly ? "true" : undefined, limit: PAGE_SIZE } });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("companyApp.list.error", "Unable to load the companies."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryString, savedOnly, t]);

    const apply = (patch) => {
        const next = new URLSearchParams();
        const values = { ...applied, page: "", ...patch };
        for (const key of KEYS) if (values[key]) next.set(key, values[key]);
        setParams(next);
    };
    const changePage = (_, value) => {
        apply({ page: value > 1 ? String(value) : "" });
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const cityOption = moroccanCities.find((city) => city.en === applied.city) || null;
    const activeCount = KEYS.filter((key) => !["sort", "page"].includes(key) && applied[key]).length;
    const { companies, pagination } = data;
    const flags = ["verified", "openNow", "onMap"];

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            {!savedOnly && <Banner />}
            <Box ref={listRef} sx={{ ...pagePaddingSx, scrollMarginTop: 80 }}>
                {!savedOnly && (
                    <Stack direction="row" sx={{ gap: 1, overflowX: "auto", pb: 1, mb: 2, scrollbarWidth: "thin" }}>
                        {CATEGORIES.map((item) => (
                            <Chip
                                key={item.value}
                                clickable
                                label={categoryLabel(t, item.value)}
                                color={applied.category === item.value ? "secondary" : "default"}
                                variant={applied.category === item.value ? "filled" : "outlined"}
                                onClick={() => apply({ category: applied.category === item.value ? "" : item.value })}
                                sx={{ flexShrink: 0, fontWeight: 600, bgcolor: applied.category === item.value ? undefined : "background.paper" }}
                            />
                        ))}
                    </Stack>
                )}
                <FilterPanel
                    title={savedOnly ? t("companyApp.saved.title", "Saved companies") : t("companyApp.list.filters", "Find a company")}
                    activeCount={activeCount}
                    onClear={() => setParams({})}
                    clearLabel={t("companyApp.list.clear", "Clear")}
                >
                    <FilterSearch
                        value={q}
                        onChange={setQ}
                        onSubmit={() => apply({ q })}
                        submitLabel={t("companyApp.list.search", "Search")}
                        placeholder={t("companyApp.list.searchPlaceholder", "Name, service… e.g. office cleaning, website, accountant")}
                        inputProps={{ maxLength: 80 }}
                    />
                    <FilterGrid min={190}>
                        <Autocomplete
                            size="small"
                            options={moroccanCities}
                            value={cityOption}
                            onChange={(_, option) => apply({ city: option?.en || "" })}
                            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} label={t("companyApp.list.city", "City")} sx={filterFieldSx} />}
                        />
                        <FilterSelect
                            label={t("companyApp.list.category", "Category")}
                            value={applied.category}
                            onChange={(value) => apply({ category: value })}
                            options={[{ value: "", label: t("companyApp.list.any", "Any") }, ...CATEGORIES.map((item) => ({ value: item.value, label: categoryLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("companyApp.list.kind", "Type")}
                            value={applied.kind}
                            onChange={(value) => apply({ kind: value })}
                            options={[{ value: "", label: t("companyApp.list.any", "Any") }, ...KINDS.map((item) => ({ value: item.value, label: kindLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("companyApp.list.language", "Speaks")}
                            value={applied.language}
                            onChange={(value) => apply({ language: value })}
                            options={[{ value: "", label: t("companyApp.list.any", "Any") }, ...LANGUAGES.map((item) => ({ value: item.value, label: languageLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("companyApp.list.sort", "Sort by")}
                            value={applied.sort || "relevance"}
                            onChange={(value) => apply({ sort: value === "relevance" ? "" : value })}
                            options={[
                                { value: "relevance", label: t("companyApp.list.sortRelevance", "Verified and most viewed first") },
                                { value: "newest", label: t("companyApp.list.sortNewest", "Newest") },
                                { value: "popular", label: t("companyApp.list.sortPopular", "Most viewed") },
                                { value: "name", label: t("companyApp.list.sortName", "Name (A–Z)") },
                            ]}
                        />
                    </FilterGrid>
                    <FilterChips
                        multiple
                        options={[
                            { value: "verified", label: t("companyApp.verified.label", "Verified business") },
                            { value: "openNow", label: t("business.hours.openNow", "Open now") },
                            { value: "onMap", label: t("companyApp.list.onMap", "On the map") },
                        ]}
                        value={flags.filter((key) => applied[key])}
                        onChange={(values) => apply(Object.fromEntries(flags.map((key) => [key, values.includes(key) ? "true" : ""])))}
                    />
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", mt: 3, mb: 2, gap: 1, flexWrap: "wrap" }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.2rem", md: "1.45rem" } }}>
                        {savedOnly ? t("companyApp.saved.title", "Saved companies") : applied.category ? categoryLabel(t, applied.category) : t("companyApp.list.title", "Companies and agencies")}
                    </Typography>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Typography variant="body2" sx={{ color: "neutral.500" }}>{t("companyApp.list.count", "{{count}} companies", { count: pagination.total || 0 })}</Typography>
                        {!savedOnly && (
                            <Button size="small" variant="outlined" color="secondary" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate(`/services-companies/map?${new URLSearchParams(Object.fromEntries(["city", "category", "q"].filter((key) => applied[key]).map((key) => [key, applied[key]]))).toString()}`)}>
                                {t("companyApp.banner.map", "On the map")}
                            </Button>
                        )}
                    </Stack>
                </Stack>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
                    {loading ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={300} sx={{ borderRadius: 4 }} />) : companies.map((company) => <CompanyCard key={company.id} company={company} />)}
                </Box>

                {!loading && !error && companies.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>
                            {savedOnly ? t("companyApp.saved.empty", "No saved company yet") : t("companyApp.list.empty", "No company matches these filters")}
                        </Typography>
                        <Typography>
                            {savedOnly ? t("companyApp.saved.emptyHint", "Tap the bookmark on a company to keep it here.") : t("companyApp.list.emptyHint", "Try another word or another city, or look around you on the map.")}
                        </Typography>
                        <Button variant="contained" color="secondary" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate(savedOnly ? "/services-companies" : "/services-companies/map")} sx={{ mt: 1 }}>
                            {savedOnly ? t("companyApp.saved.browse", "Find a company") : t("companyApp.banner.mapSearch", "Search on the map")}
                        </Button>
                    </Stack>
                )}

                {pagination.totalPages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination count={pagination.totalPages} page={Math.min(page, pagination.totalPages)} onChange={changePage} color="secondary" shape="rounded" />
                    </Stack>
                )}
            </Box>
        </Box>
    );
}
