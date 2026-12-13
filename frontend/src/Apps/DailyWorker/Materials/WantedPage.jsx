// src/Apps/DailyWorker/Materials/WantedPage.jsx
// /daily-worker/materials/wanted — material market, "Wanted" tab: what
// people are looking for. If you have it, open the ad and send an offer.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Pagination, Skeleton, Stack, TextField, Typography } from "@mui/material";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import PublishWorkerFab from "../Components/PublishWorkerFab";
import MarketTabs from "./MarketTabs";
import WantedCard from "./WantedCard";
import { langOf, materialGridSx, useMaterialOptions } from "./materialFormat";

const PAGE_SIZE = 24;
const FILTER_KEYS = ["q", "category", "kind", "city"];

const readFilters = (params) => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || ""]));
const writeParams = (filters, extra = {}) => {
    const params = new URLSearchParams();
    for (const key of FILTER_KEYS) if (filters[key]) params.set(key, filters[key]);
    for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
    return params;
};

export default function WantedPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const { options } = useMaterialOptions();

    const applied = readFilters(params);
    const page = Math.max(1, Number(params.get("page")) || 1);
    const queryString = params.toString();
    const [draft, setDraft] = useState(applied);
    const [draftSource, setDraftSource] = useState(queryString);
    if (draftSource !== queryString) {
        setDraftSource(queryString);
        setDraft(applied);
    }

    const [data, setData] = useState({ items: [], total: 0, pages: 1 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setError("");
                const query = Object.fromEntries(new URLSearchParams(queryString));
                const response = await axiosInstance.get("/workers/materials/wanted", { params: { ...query, page, limit: PAGE_SIZE } });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("workersApp.materials.wanted.listError", "Unable to load the wanted ads."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryString, page, t]);

    const apply = (next = draft) => setParams(writeParams(next));
    const applyNow = (key, value) => {
        const next = { ...draft, [key]: value };
        setDraft(next);
        apply(next);
    };
    const reset = () => setParams({});
    const categories = [{ value: "", label: t("workersApp.materials.filters.allCategories", "All categories") }, ...(options?.categories || []).map((category) => ({ value: category.id, label: category.labels[lang] || category.labels.en }))];
    const cityOption = moroccanCities.find((city) => city.en === draft.city) || null;
    const activeCount = FILTER_KEYS.filter((key) => key !== "q" && applied[key]).length;

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            <Box sx={pagePaddingSx}>
                <PageHeader
                    icon={<HandymanOutlinedIcon />}
                    title={t("workersApp.materials.list.title", "Material market")}
                    subtitle={t("workersApp.materials.wanted.subtitle", "What people are looking for. You have it? Send an offer: your number is shared only if they accept.")}
                />
                <MarketTabs value="wanted" />

                <FilterPanel title={t("workersApp.materials.wanted.filtersTitle", "Find a wanted ad")} activeCount={activeCount} onClear={reset} clearLabel={t("workersApp.filters.clear", "Clear")}>
                    <FilterSearch
                        value={draft.q}
                        onChange={(value) => setDraft((current) => ({ ...current, q: value }))}
                        onSubmit={() => apply()}
                        placeholder={t("workersApp.materials.filters.search", "Search: perforateur, bétonnière, échafaudage…")}
                        submitLabel={t("workersApp.filters.search", "Search")}
                    />
                    <FilterChips
                        value={applied.kind}
                        onChange={(value) => applyNow("kind", value === applied.kind ? "" : value)}
                        options={[
                            { value: "buy", label: t("workersApp.materials.wanted.wantBuy", "Want to buy") },
                            { value: "rent", label: t("workersApp.materials.wanted.wantRent", "Want to rent") },
                        ]}
                    />
                    <FilterGrid min={200}>
                        <FilterSelect label={t("workersApp.materials.filters.category", "Category")} value={draft.category} onChange={(value) => applyNow("category", value)} options={categories} />
                        <Autocomplete
                            size="small"
                            options={moroccanCities}
                            value={cityOption}
                            onChange={(_, option) => applyNow("city", option?.en || "")}
                            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} label={t("workersApp.filters.city", "City")} sx={filterFieldSx} />}
                        />
                    </FilterGrid>
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1.5, mt: { xs: 2.5, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
                    <Box>
                        <Typography variant="h5" sx={{ fontWeight: 700, color: "neutral.900", fontSize: { xs: "1.2rem", sm: "1.4rem", md: "1.5rem" } }}>
                            {t("workersApp.materials.wanted.heading", "Wanted")}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "neutral.500" }}>
                            {t("workersApp.materials.wanted.count", "{{count}} ads", { count: data.total || 0 })}
                        </Typography>
                    </Box>
                </Stack>

                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={materialGridSx}>
                    {loading
                        ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={300} sx={{ borderRadius: 4 }} />)
                        : data.items.map((wanted) => <WantedCard key={wanted.id} wanted={wanted} options={options} onClick={() => navigate(`/daily-worker/materials/wanted/${wanted.id}`)} />)}
                </Box>

                {!loading && !error && data.items.length === 0 && (
                    <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <PersonSearchOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>
                            {t("workersApp.materials.wanted.empty", "No wanted ad here")}
                        </Typography>
                        <Typography>{t("workersApp.materials.wanted.emptyHint", "Can't find the material you need? Post a wanted ad: owners near you are notified.")}</Typography>
                        <Button variant="contained" onClick={() => navigate("/daily-worker/materials/wanted/new")}>
                            {t("workersApp.materials.wanted.post", "Post a wanted ad")}
                        </Button>
                    </Stack>
                )}

                {data.pages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination
                            count={data.pages}
                            page={Math.min(page, data.pages)}
                            onChange={(_, next) => {
                                setParams(writeParams(applied, { page: next > 1 ? String(next) : "" }));
                                window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            color="primary"
                            shape="rounded"
                        />
                    </Stack>
                )}
            </Box>

            <PublishWorkerFab
                to="/daily-worker/materials/wanted/new"
                label={t("workersApp.materials.wanted.post", "Post a wanted ad")}
                tooltip={t("workersApp.materials.wanted.fabTooltip", "Looking for material you can't find?")}
            />
        </Box>
    );
}
