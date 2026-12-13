// src/Apps/DailyWorker/Materials/MaterialsPage.jsx
// /daily-worker/materials — material market: tools, machines and leftover
// materials of workers, new or used, for sale and / or rent.
// Filters live in the address (back / forward keep them).

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Pagination, Skeleton, Stack, TextField, Typography } from "@mui/material";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";

import axiosInstance from "../../../api/axiosInstance";
import moroccanCities from "../../../data/moroccanCities";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterField, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import PublishWorkerFab from "../Components/PublishWorkerFab";
import MaterialCard from "./MaterialCard";
import MarketTabs from "./MarketTabs";
import { conditionLabel, langOf, materialGridSx, useMaterialOptions } from "./materialFormat";

const PAGE_SIZE = 24;
const FILTER_KEYS = ["q", "category", "mode", "condition", "city", "delivery", "maxPrice"];
const ALL = "";

const readFilters = (params) => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || ""]));
const writeParams = (filters, extra = {}) => {
    const params = new URLSearchParams();
    for (const key of FILTER_KEYS) if (filters[key]) params.set(key, filters[key]);
    for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
    return params;
};


export default function MaterialsPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const { options } = useMaterialOptions();

    const applied = readFilters(params);
    const page = Math.max(1, Number(params.get("page")) || 1);
    const sort = params.get("sort") || "recent";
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
                const response = await axiosInstance.get("/workers/materials", { params: { ...query, page, limit: PAGE_SIZE } });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("workersApp.materials.list.error", "Unable to load the material market."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryString, page, t]);

    const edit = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
    const keepSort = sort !== "recent" ? sort : "";
    const apply = (next = draft) => setParams(writeParams(next, { sort: keepSort }));
    const reset = () => setParams(keepSort ? { sort: keepSort } : {});
    // Chips and selects apply at once; text fields wait for "Search".
    const applyNow = (key, value) => {
        const next = { ...draft, [key]: value };
        setDraft(next);
        apply(next);
    };
    const changePage = (_, next) => {
        setParams(writeParams(applied, { sort: keepSort, page: next > 1 ? String(next) : "" }));
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const categories = [{ value: ALL, label: t("workersApp.materials.filters.allCategories", "All categories") }, ...(options?.categories || []).map((category) => ({ value: category.id, label: category.labels[lang] || category.labels.en }))];
    const cityOption = moroccanCities.find((city) => city.en === draft.city) || null;
    const activeCount = FILTER_KEYS.filter((key) => key !== "q" && applied[key]).length;

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            <Box sx={pagePaddingSx}>
                <PageHeader
                    icon={<HandymanOutlinedIcon />}
                    title={t("workersApp.materials.list.title", "Material market")}
                    subtitle={t("workersApp.materials.list.subtitle", "Tools, machines and leftover materials of workers, new or used, to buy or rent near you.")}
                />
                <MarketTabs value="offers" />

                <FilterPanel title={t("workersApp.materials.filters.title", "Find material")} activeCount={activeCount} onClear={reset} clearLabel={t("workersApp.filters.clear", "Clear")}>
                    <FilterSearch
                        value={draft.q}
                        onChange={(value) => edit("q", value)}
                        onSubmit={() => apply()}
                        placeholder={t("workersApp.materials.filters.search", "Search: perforateur, bétonnière, échafaudage…")}
                        submitLabel={t("workersApp.filters.search", "Search")}
                    />
                    <FilterChips
                        value={applied.mode}
                        onChange={(value) => applyNow("mode", value === applied.mode ? "" : value)}
                        options={[
                            { value: "sale", label: t("workersApp.materials.forSale", "For sale") },
                            { value: "rent", label: t("workersApp.materials.forRent", "For rent") },
                        ]}
                    />
                    <FilterGrid min={190}>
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
                        <FilterSelect
                            label={t("workersApp.materials.filters.condition", "Condition")}
                            value={draft.condition}
                            onChange={(value) => applyNow("condition", value)}
                            options={[
                                { value: ALL, label: t("workersApp.materials.filters.anyCondition", "New or used") },
                                { value: "new", label: conditionLabel(t, "new") },
                                { value: "new,likeNew", label: t("workersApp.materials.filters.likeNewOrNew", "New or like new") },
                                { value: "likeNew,good,fair", label: t("workersApp.materials.filters.used", "Used") },
                                { value: "forParts", label: conditionLabel(t, "forParts") },
                            ]}
                        />
                        <FilterField
                            type="number"
                            label={draft.mode === "rent" ? t("workersApp.materials.filters.maxRent", "Max rent (MAD)") : t("workersApp.materials.filters.maxPrice", "Max price (MAD)")}
                            value={draft.maxPrice}
                            onChange={(value) => edit("maxPrice", value)}
                        />
                        <FilterSelect
                            label={t("workersApp.materials.filters.delivery", "Delivery")}
                            value={draft.delivery}
                            onChange={(value) => applyNow("delivery", value)}
                            options={[
                                { value: ALL, label: t("workersApp.materials.filters.anyDelivery", "With or without") },
                                { value: "1", label: t("workersApp.materials.filters.withDelivery", "Seller delivers") },
                            ]}
                        />
                    </FilterGrid>
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: { xs: "flex-start", sm: "center" }, justifyContent: "space-between", flexWrap: "wrap", gap: 1.5, mt: { xs: 2.5, sm: 3 }, mb: { xs: 2, sm: 3 } }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="h5" sx={{ fontWeight: 700, color: "neutral.900", fontSize: { xs: "1.2rem", sm: "1.4rem", md: "1.5rem" } }}>
                            {t("workersApp.materials.list.heading", "Material")}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "neutral.500" }}>
                            {t("workersApp.materials.list.count", "{{count}} listings", { count: data.total || 0 })}
                        </Typography>
                    </Box>
                    <Box sx={{ minWidth: 200 }}>
                        <FilterSelect
                            label={t("workersApp.sort.label", "Sort by")}
                            value={sort}
                            onChange={(value) => setParams(writeParams(applied, { sort: value !== "recent" ? value : "" }))}
                            options={[
                                { value: "recent", label: t("workersApp.sort.newest", "Newest") },
                                { value: "priceAsc", label: t("workersApp.sort.priceAsc", "Price: low to high") },
                                { value: "priceDesc", label: t("workersApp.sort.priceDesc", "Price: high to low") },
                            ]}
                        />
                    </Box>
                </Stack>

                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={materialGridSx}>
                    {loading
                        ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={340} sx={{ borderRadius: 4 }} />)
                        : data.items.map((material) => <MaterialCard key={material.id} material={material} options={options} onClick={() => navigate(`/daily-worker/materials/${material.id}`)} />)}
                </Box>

                {!loading && !error && data.items.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>
                            {t("workersApp.materials.list.empty", "No material matches these filters")}
                        </Typography>
                        <Typography>{t("workersApp.materials.list.emptyHintWanted", "Can't find it? Post a wanted ad: owners near you are notified and send you offers.")}</Typography>
                        <Stack direction="row" spacing={1}>
                            {activeCount > 0 && <Button onClick={reset}>{t("workersApp.filters.clear", "Clear")}</Button>}
                            <Button variant="contained" onClick={() => navigate("/daily-worker/materials/wanted/new")}>
                                {t("workersApp.materials.wanted.post", "Post a wanted ad")}
                            </Button>
                        </Stack>
                    </Stack>
                )}

                {data.pages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination count={data.pages} page={Math.min(page, data.pages)} onChange={changePage} color="primary" shape="rounded" />
                    </Stack>
                )}
            </Box>

            <PublishWorkerFab
                to="/daily-worker/materials/new"
                label={t("workersApp.materials.fab", "Sell or rent out")}
                tooltip={t("workersApp.materials.fabTooltip", "Publish material for sale or rent")}
            />
        </Box>
    );
}
