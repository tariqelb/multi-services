// src/Apps/Delivery/List/CouriersPage.jsx
//
// /delivery-man — delivery men: banner (post a delivery, the map, become a
// delivery man), then the list with filters kept in the address
// (?city=Agadir&service=food&available=true). /delivery-man/saved: my delivery men.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Pagination, Skeleton, Stack, TextField, Typography } from "@mui/material";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import CourierBanner from "../Components/CourierBanner";
import CourierCard from "../Components/CourierCard";
import { SERVICES, VEHICLE_TYPES, langOf, serviceLabel, vehicleLabel } from "../courierFormat";

const PAGE_SIZE = 12;
const KEYS = ["q", "city", "vehicleType", "minKg", "service", "available", "cash", "buy", "thermal", "saved", "sort"];
const read = (params) => Object.fromEntries(KEYS.map((key) => [key, params.get(key) || ""]));
const WEIGHTS = [5, 10, 20, 50, 150];

export default function CouriersPage({ savedOnly = false }) {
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
    const [data, setData] = useState({ couriers: [], pagination: { total: 0, totalPages: 1 } });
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
                const extras = [query.cash ? "cashOnDelivery" : "", query.buy ? "buyForMe" : ""].filter(Boolean).join(",");
                const features = [query.thermal ? "thermalBag" : ""].filter(Boolean).join(",");
                const response = await axiosInstance.get("/courier/couriers", {
                    params: { ...query, cash: undefined, buy: undefined, thermal: undefined, extras: extras || undefined, features: features || undefined, saved: savedOnly ? "true" : query.saved, limit: PAGE_SIZE },
                });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("deliveryApp.list.error", "Unable to load the delivery men."));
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
    const { couriers, pagination } = data;
    const flags = ["available", "cash", "buy", "thermal", ...(savedOnly ? [] : ["saved"])];

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            {!savedOnly && <CourierBanner />}
            <Box ref={listRef} sx={{ ...pagePaddingSx, scrollMarginTop: 80 }}>
                <FilterPanel
                    title={savedOnly ? t("deliveryApp.saved.title", "Saved delivery men") : t("deliveryApp.list.filters", "Find a delivery man")}
                    activeCount={activeCount}
                    onClear={() => setParams({})}
                    clearLabel={t("deliveryApp.list.clear", "Clear")}
                >
                    <FilterSearch
                        value={q}
                        onChange={setQ}
                        onSubmit={() => apply({ q })}
                        submitLabel={t("deliveryApp.list.search", "Search")}
                        placeholder={t("deliveryApp.list.searchPlaceholder", "Name, company, vehicle… e.g. Isuzu, Amrani Delivery")}
                        inputProps={{ maxLength: 80 }}
                    />
                    <FilterGrid min={190}>
                        {cityPicker("city", t("deliveryApp.list.city", "City"))}
                        <FilterSelect
                            label={t("deliveryApp.list.vehicle", "Vehicle")}
                            value={applied.vehicleType}
                            onChange={(value) => apply({ vehicleType: value })}
                            options={[{ value: "", label: t("deliveryApp.list.any", "Any") }, ...VEHICLE_TYPES.map((item) => ({ value: item.value, label: vehicleLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("deliveryApp.list.minKg", "Carries at least")}
                            value={applied.minKg}
                            onChange={(value) => apply({ minKg: value })}
                            options={[{ value: "", label: t("deliveryApp.list.any", "Any") }, ...WEIGHTS.map((value) => ({ value: String(value), label: value >= 1000 ? `${value / 1000} t` : `${value} kg` }))]}
                        />
                        <FilterSelect
                            label={t("deliveryApp.list.service", "To move")}
                            value={applied.service}
                            onChange={(value) => apply({ service: value })}
                            options={[{ value: "", label: t("deliveryApp.list.any", "Any") }, ...SERVICES.filter((item) => item.value !== "other").map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("deliveryApp.list.sort", "Sort by")}
                            value={applied.sort || "available"}
                            onChange={(value) => apply({ sort: value === "available" ? "" : value })}
                            options={[
                                { value: "available", label: t("deliveryApp.list.sortAvailable", "Available first") },
                                { value: "jobs", label: t("deliveryApp.list.sortJobs", "Most jobs") },
                                { value: "capacity", label: t("deliveryApp.list.sortCapacity", "Carries the most") },
                                { value: "price", label: t("deliveryApp.list.sortPrice", "Lowest starting price") },
                                { value: "newest", label: t("deliveryApp.list.sortNewest", "Newest") },
                            ]}
                        />
                    </FilterGrid>
                    <FilterChips
                        multiple
                        options={[
                            { value: "available", label: t("deliveryApp.availableNow", "Available now") },
                            { value: "cash", label: t("deliveryApp.list.cash", "Cash on delivery") },
                            { value: "buy", label: t("deliveryApp.list.buy", "Buys for you") },
                            { value: "thermal", label: t("deliveryApp.list.thermal", "Thermal bag") },
                            ...(savedOnly ? [] : [{ value: "saved", label: t("deliveryApp.list.saved", "My saved") }]),
                        ]}
                        value={flags.filter((key) => applied[key])}
                        onChange={(values) => apply(Object.fromEntries(flags.map((key) => [key, values.includes(key) ? "true" : ""])))}
                    />
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", mt: 3, mb: 2, gap: 1 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.2rem", md: "1.45rem" } }}>
                        {savedOnly ? t("deliveryApp.saved.title", "Saved delivery men") : t("deliveryApp.list.title", "Delivery men")}
                    </Typography>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Typography variant="body2" sx={{ color: "neutral.500" }}>
                            {t("deliveryApp.list.count", "{{count}} delivery men", { count: pagination.total || 0 })}
                        </Typography>
                        {!savedOnly && (
                            <Button size="small" variant="outlined" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate(`/delivery-man/map${applied.city ? `?city=${encodeURIComponent(applied.city)}` : ""}`)}>
                                {t("deliveryApp.list.onMap", "On the map")}
                            </Button>
                        )}
                    </Stack>
                </Stack>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
                    {loading
                        ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={320} sx={{ borderRadius: 4 }} />)
                        : couriers.map((courier) => (
                              <CourierCard
                                  key={courier.id}
                                  courier={courier}
                                  onClick={() => navigate(`/delivery-man/${courier.id}`)}
                                  onSavedChange={savedOnly ? (saved) => !saved && setData((current) => ({ ...current, couriers: current.couriers.filter((item) => item.id !== courier.id) })) : undefined}
                              />
                          ))}
                </Box>

                {!loading && !error && couriers.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>
                            {savedOnly ? t("deliveryApp.saved.empty", "No saved delivery man yet") : t("deliveryApp.list.empty", "No delivery man matches these filters")}
                        </Typography>
                        <Typography>
                            {savedOnly
                                ? t("deliveryApp.saved.emptyHint", "Tap the bookmark on a delivery man to keep him here.")
                                : t("deliveryApp.list.emptyHint", "Post your request anyway: the delivery men of your city receive it and send their price.")}
                        </Typography>
                        <Button variant="contained" startIcon={<PostAddRoundedIcon />} onClick={() => navigate(savedOnly ? "/delivery-man" : "/delivery-man/request")} sx={{ mt: 1 }}>
                            {savedOnly ? t("deliveryApp.saved.browse", "Find a delivery man") : t("deliveryApp.banner.request", "Post a delivery request")}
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
