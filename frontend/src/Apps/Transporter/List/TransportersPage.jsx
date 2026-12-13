// src/Apps/Transporter/List/TransportersPage.jsx
//
// /transporter — transporters: banner (post a request, publish my vehicle),
// then the list with filters kept in the address (?city=Agadir&minKg=1000).

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Pagination, Skeleton, Stack, TextField, Typography } from "@mui/material";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import TransporterBanner from "../Components/TransporterBanner";
import TransporterCard from "../Components/TransporterCard";
import { SERVICES, VEHICLE_TYPES, langOf, serviceLabel, vehicleLabel } from "../transporterFormat";

const PAGE_SIZE = 12;
const KEYS = ["q", "city", "area", "toCity", "vehicleType", "minKg", "service", "available", "helpers", "covered", "saved", "sort"];
const read = (params) => Object.fromEntries(KEYS.map((key) => [key, params.get(key) || ""]));
const WEIGHTS = [300, 1000, 1500, 3500, 8000, 20000];

export default function TransportersPage({ savedOnly = false }) {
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
    const [data, setData] = useState({ transporters: [], pagination: { total: 0, totalPages: 1 } });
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
                const extras = [query.helpers ? "helpers" : ""].filter(Boolean).join(",");
                const features = [query.covered ? "covered" : ""].filter(Boolean).join(",");
                const response = await axiosInstance.get("/transporter/transporters", {
                    params: { ...query, helpers: undefined, covered: undefined, extras: extras || undefined, features: features || undefined, saved: savedOnly ? "true" : query.saved, limit: PAGE_SIZE },
                });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("transporterApp.list.error", "Unable to load the transporters."));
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
        const values = { ...applied, ...patch };
        if (values.area !== "intercity") values.toCity = "";
        for (const key of KEYS) if (values[key]) next.set(key, values[key]);
        setParams(next);
    };
    const changePage = (_, value) => {
        const next = new URLSearchParams(params);
        if (value > 1) next.set("page", String(value));
        else next.delete("page");
        setParams(next);
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const cityOption = (value) => moroccanCities.find((city) => city.en === value) || null;
    const cityPicker = (key, label) => (
        <Autocomplete
            size="small"
            options={moroccanCities}
            value={cityOption(applied[key])}
            onChange={(_, option) => apply({ [key]: option?.en || "" })}
            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
            isOptionEqualToValue={(option, value) => option.en === value.en}
            renderInput={(props) => <TextField {...props} label={label} sx={filterFieldSx} />}
        />
    );
    const activeCount = KEYS.filter((key) => key !== "sort" && applied[key]).length;
    const { transporters, pagination } = data;
    const flags = ["available", "helpers", "covered", ...(savedOnly ? [] : ["saved"])];

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            {!savedOnly && <TransporterBanner />}
            <Box ref={listRef} sx={{ ...pagePaddingSx, scrollMarginTop: 80 }}>
                <FilterPanel
                    title={savedOnly ? t("transporterApp.saved.title", "Saved transporters") : t("transporterApp.list.filters", "Find a transporter")}
                    activeCount={activeCount}
                    onClear={() => setParams({})}
                    clearLabel={t("transporterApp.list.clear", "Clear")}
                >
                    <FilterChips
                        options={[
                            { value: "", label: t("transporterApp.list.allAreas", "All transporters") },
                            { value: "city", label: t("transporterApp.areas.city", "Inside the city") },
                            { value: "intercity", label: t("transporterApp.areas.intercity", "City to city") },
                        ]}
                        value={applied.area}
                        onChange={(value) => apply({ area: value })}
                    />
                    <FilterSearch
                        value={q}
                        onChange={setQ}
                        onSubmit={() => apply({ q })}
                        submitLabel={t("transporterApp.list.search", "Search")}
                        placeholder={t("transporterApp.list.searchPlaceholder", "Name, company, vehicle… e.g. Isuzu, Amrani Transport")}
                        inputProps={{ maxLength: 80 }}
                    />
                    <FilterGrid min={190}>
                        {cityPicker("city", applied.area === "intercity" ? t("transporterApp.list.fromCity", "From") : t("transporterApp.list.city", "City"))}
                        {applied.area === "intercity" && cityPicker("toCity", t("transporterApp.list.toCity", "To"))}
                        <FilterSelect
                            label={t("transporterApp.list.vehicle", "Vehicle")}
                            value={applied.vehicleType}
                            onChange={(value) => apply({ vehicleType: value })}
                            options={[{ value: "", label: t("transporterApp.list.any", "Any") }, ...VEHICLE_TYPES.map((item) => ({ value: item.value, label: vehicleLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("transporterApp.list.minKg", "Carries at least")}
                            value={applied.minKg}
                            onChange={(value) => apply({ minKg: value })}
                            options={[{ value: "", label: t("transporterApp.list.any", "Any") }, ...WEIGHTS.map((value) => ({ value: String(value), label: value >= 1000 ? `${value / 1000} t` : `${value} kg` }))]}
                        />
                        <FilterSelect
                            label={t("transporterApp.list.service", "To move")}
                            value={applied.service}
                            onChange={(value) => apply({ service: value })}
                            options={[{ value: "", label: t("transporterApp.list.any", "Any") }, ...SERVICES.filter((item) => item.value !== "other").map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("transporterApp.list.sort", "Sort by")}
                            value={applied.sort || "available"}
                            onChange={(value) => apply({ sort: value === "available" ? "" : value })}
                            options={[
                                { value: "available", label: t("transporterApp.list.sortAvailable", "Available first") },
                                { value: "jobs", label: t("transporterApp.list.sortJobs", "Most jobs") },
                                { value: "capacity", label: t("transporterApp.list.sortCapacity", "Biggest vehicles") },
                                { value: "price", label: t("transporterApp.list.sortPrice", "Lowest starting price") },
                                { value: "newest", label: t("transporterApp.list.sortNewest", "Newest") },
                            ]}
                        />
                    </FilterGrid>
                    <FilterChips
                        multiple
                        options={[
                            { value: "available", label: t("transporterApp.availableNow", "Available now") },
                            { value: "helpers", label: t("transporterApp.list.withHelpers", "With helpers") },
                            { value: "covered", label: t("transporterApp.list.covered", "Covered vehicle") },
                            ...(savedOnly ? [] : [{ value: "saved", label: t("transporterApp.list.saved", "My saved") }]),
                        ]}
                        value={flags.filter((key) => applied[key])}
                        onChange={(values) => apply(Object.fromEntries(flags.map((key) => [key, values.includes(key) ? "true" : ""])))}
                    />
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", mt: 3, mb: 2, gap: 1 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.2rem", md: "1.45rem" } }}>
                        {savedOnly ? t("transporterApp.saved.title", "Saved transporters") : t("transporterApp.list.title", "Transporters")}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "neutral.500" }}>
                        {t("transporterApp.list.count", "{{count}} transporters", { count: pagination.total || 0 })}
                    </Typography>
                </Stack>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
                    {loading
                        ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={320} sx={{ borderRadius: 4 }} />)
                        : transporters.map((transporter) => (
                              <TransporterCard
                                  key={transporter.id}
                                  transporter={transporter}
                                  onClick={() => navigate(`/transporter/${transporter.id}`)}
                                  onSavedChange={savedOnly ? (saved) => !saved && setData((current) => ({ ...current, transporters: current.transporters.filter((item) => item.id !== transporter.id) })) : undefined}
                              />
                          ))}
                </Box>

                {!loading && !error && transporters.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>
                            {savedOnly ? t("transporterApp.saved.empty", "No saved transporter yet") : t("transporterApp.list.empty", "No transporter matches these filters")}
                        </Typography>
                        <Typography>
                            {savedOnly
                                ? t("transporterApp.saved.emptyHint", "Tap the bookmark on a transporter to keep him here.")
                                : t("transporterApp.list.emptyHint", "Post your request anyway: the transporters of your city receive it and send their price.")}
                        </Typography>
                        <Button variant="contained" startIcon={<PostAddRoundedIcon />} onClick={() => navigate(savedOnly ? "/transporter" : "/transporter/request")} sx={{ mt: 1 }}>
                            {savedOnly ? t("transporterApp.saved.browse", "Find a transporter") : t("transporterApp.banner.request", "Post a transport request")}
                        </Button>
                    </Stack>
                )}

                {pagination.totalPages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination count={pagination.totalPages} page={Math.min(page, pagination.totalPages)} onChange={changePage} color="primary" shape="rounded" />
                    </Stack>
                )}
            </Box>
        </Box>
    );
}
