// src/Apps/Restaurants/List/RestaurantsPage.jsx
//
// /restaurants — the directory: banner (the map, publish my restaurant),
// cuisines, then two tabs:
//   - Restaurants: search by name, cuisine or dish, filters kept in the address
//     (?q=tacos&city=Agadir&cuisine=tacos&mode=delivery&openNow=true);
//   - Dishes (?tab=dishes): "tacos" -> the dishes and their prices everywhere,
//     cheapest first.
// /restaurants/saved: my saved restaurants.
// API: GET /api/restaurant/restaurants, GET /api/restaurant/dishes

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, Pagination, Skeleton, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import LunchDiningRoundedIcon from "@mui/icons-material/LunchDiningRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import RestaurantCard from "../Components/RestaurantCard";
import DishCard from "../Components/DishCard";
import { COLOR, CUISINES, KINDS, MODES, cuisineLabel, filledSx, kindLabel, langOf, modeLabel, outlinedSx } from "../restaurantFormat";

const PAGE_SIZE = 12;
const KEYS = ["tab", "q", "city", "cuisine", "kind", "mode", "maxPrice", "openNow", "onMap", "sort", "page"];
const read = (params) => Object.fromEntries(KEYS.map((key) => [key, params.get(key) || ""]));
const PRICES = [30, 50, 80, 120, 200];

function Banner() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Box sx={{ background: `linear-gradient(135deg, #450A0A 0%, ${COLOR} 60%, #FB923C 120%)`, color: "#fff", px: { xs: 2, md: 4 }, py: { xs: 3.5, md: 5 } }}>
            <Box sx={{ maxWidth: 1200, mx: "auto" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1, opacity: 0.9 }}>
                    <RestaurantRoundedIcon />
                    <Typography sx={{ fontWeight: 700 }}>{t("restaurantApp.banner.badge", "Snacks & Restaurants")}</Typography>
                </Stack>
                <Typography component="h1" sx={{ fontWeight: 900, fontSize: { xs: "1.7rem", md: "2.4rem" }, lineHeight: 1.2, maxWidth: 720 }}>
                    {t("restaurantApp.banner.title", "Hungry? Find a snack or a restaurant near you")}
                </Typography>
                <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,.88)", maxWidth: 640 }}>
                    {t("restaurantApp.banner.text", "Search by name or by dish, see the menus and prices, then call or write on WhatsApp to order.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mt: 2.5 }}>
                    <Button variant="contained" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate("/restaurants/map")} sx={{ bgcolor: "#fff", color: "#7F1D1D", fontWeight: 800, "&:hover": { bgcolor: "#FEE2E2" } }}>
                        {t("restaurantApp.banner.map", "Search on the map")}
                    </Button>
                    <Button startIcon={<AddBusinessRoundedIcon />} onClick={() => navigate("/restaurants/publish")} sx={{ color: "#fff", fontWeight: 700, "&:hover": { bgcolor: "rgba(255,255,255,.08)" } }}>
                        {t("restaurantApp.banner.publish", "Publish my restaurant")}
                    </Button>
                </Stack>
            </Box>
        </Box>
    );
}

export default function RestaurantsPage({ savedOnly = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const queryString = params.toString();
    const applied = read(params);
    const dishes = !savedOnly && applied.tab === "dishes";
    const page = Math.max(1, Number(params.get("page")) || 1);

    const [q, setQ] = useState(applied.q);
    const [qSource, setQSource] = useState(applied.q);
    if (qSource !== applied.q) {
        setQSource(applied.q);
        setQ(applied.q);
    }
    const [data, setData] = useState({ items: [], pagination: { total: 0, totalPages: 1 } });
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
                delete query.tab;
                if (dishes) {
                    if (!query.q) {
                        if (!cancelled) setData({ items: [], pagination: { total: 0, totalPages: 1 } });
                        return;
                    }
                    const response = await axiosInstance.get("/restaurant/dishes", { params: query });
                    if (!cancelled) setData({ items: response.data.dishes || [], pagination: response.data.pagination });
                } else {
                    const response = await axiosInstance.get("/restaurant/restaurants", { params: { ...query, saved: savedOnly ? "true" : undefined, limit: PAGE_SIZE } });
                    if (!cancelled) setData({ items: response.data.restaurants || [], pagination: response.data.pagination });
                }
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("restaurantApp.list.error", "Unable to load the restaurants."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryString, savedOnly, dishes, t]);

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
    const activeCount = KEYS.filter((key) => !["sort", "page", "tab"].includes(key) && applied[key]).length;
    const { items, pagination } = data;
    const flags = ["openNow", "onMap"];
    const mapLink = `/restaurants/map?${new URLSearchParams(Object.fromEntries(["city", "cuisine", "q"].filter((key) => applied[key]).map((key) => [key, applied[key]]))).toString()}`;

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            {!savedOnly && <Banner />}
            <Box ref={listRef} sx={{ ...pagePaddingSx, scrollMarginTop: 80 }}>
                {!savedOnly && (
                    <>
                        <Tabs
                            value={dishes ? "dishes" : "restaurants"}
                            onChange={(_, value) => apply({ tab: value === "dishes" ? "dishes" : "", sort: "" })}
                            sx={{ mb: 2, "& .Mui-selected": { color: `${COLOR} !important` }, "& .MuiTabs-indicator": { bgcolor: COLOR } }}
                        >
                            <Tab value="restaurants" icon={<StorefrontRoundedIcon />} iconPosition="start" label={t("restaurantApp.list.tabRestaurants", "Restaurants")} sx={{ fontWeight: 700, minHeight: 48 }} />
                            <Tab value="dishes" icon={<LunchDiningRoundedIcon />} iconPosition="start" label={t("restaurantApp.list.tabDishes", "Dishes")} sx={{ fontWeight: 700, minHeight: 48 }} />
                        </Tabs>
                        <Stack direction="row" sx={{ gap: 1, overflowX: "auto", pb: 1, mb: 2, scrollbarWidth: "thin" }}>
                            {CUISINES.map((item) => (
                                <Chip
                                    key={item.value}
                                    clickable
                                    label={cuisineLabel(t, item.value)}
                                    variant={applied.cuisine === item.value ? "filled" : "outlined"}
                                    onClick={() => apply({ cuisine: applied.cuisine === item.value ? "" : item.value })}
                                    sx={{ flexShrink: 0, fontWeight: 600, ...(applied.cuisine === item.value ? { bgcolor: COLOR, color: "#fff", "&:hover": { bgcolor: "#B91C1C" } } : { bgcolor: "background.paper" }) }}
                                />
                            ))}
                        </Stack>
                    </>
                )}
                <FilterPanel
                    title={savedOnly ? t("restaurantApp.saved.title", "Saved restaurants") : dishes ? t("restaurantApp.list.findDish", "Find a dish") : t("restaurantApp.list.filters", "Find a restaurant")}
                    activeCount={activeCount}
                    onClear={() => setParams(dishes ? { tab: "dishes" } : {})}
                    clearLabel={t("restaurantApp.list.clear", "Clear")}
                >
                    <FilterSearch
                        value={q}
                        onChange={setQ}
                        onSubmit={() => apply({ q })}
                        submitLabel={t("restaurantApp.list.search", "Search")}
                        placeholder={dishes ? t("restaurantApp.list.dishPlaceholder", "A dish… e.g. tacos, pizza, tajine, msemen") : t("restaurantApp.list.searchPlaceholder", "Name or dish… e.g. pizza, Snack Atlas, café")}
                        inputProps={{ maxLength: 80 }}
                    />
                    <FilterGrid min={180}>
                        <Autocomplete
                            size="small"
                            options={moroccanCities}
                            value={cityOption}
                            onChange={(_, option) => apply({ city: option?.en || "" })}
                            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                            isOptionEqualToValue={(option, value) => option.en === value.en}
                            renderInput={(props) => <TextField {...props} label={t("restaurantApp.list.city", "City")} sx={filterFieldSx} />}
                        />
                        <FilterSelect
                            label={t("restaurantApp.list.mode", "How")}
                            value={applied.mode}
                            onChange={(value) => apply({ mode: value })}
                            options={[{ value: "", label: t("restaurantApp.list.any", "Any") }, ...MODES.map((item) => ({ value: item.value, label: modeLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={dishes ? t("restaurantApp.list.maxDishPrice", "Price up to") : t("restaurantApp.list.maxPrice", "Per person up to")}
                            value={applied.maxPrice}
                            onChange={(value) => apply({ maxPrice: value })}
                            options={[{ value: "", label: t("restaurantApp.list.any", "Any") }, ...PRICES.map((value) => ({ value: String(value), label: `${value} ${t("restaurantApp.currency", "MAD")}` }))]}
                        />
                        {!dishes && (
                            <FilterSelect
                                label={t("restaurantApp.list.kind", "Type")}
                                value={applied.kind}
                                onChange={(value) => apply({ kind: value })}
                                options={[{ value: "", label: t("restaurantApp.list.any", "Any") }, ...KINDS.map((item) => ({ value: item.value, label: kindLabel(t, item.value) }))]}
                            />
                        )}
                        {!dishes && (
                            <FilterSelect
                                label={t("restaurantApp.list.sort", "Sort by")}
                                value={applied.sort || "relevance"}
                                onChange={(value) => apply({ sort: value === "relevance" ? "" : value })}
                                options={[
                                    { value: "relevance", label: t("restaurantApp.list.sortRelevance", "Most viewed first") },
                                    { value: "cheapest", label: t("restaurantApp.list.sortCheapest", "Cheapest") },
                                    { value: "newest", label: t("restaurantApp.list.sortNewest", "Newest") },
                                    { value: "name", label: t("restaurantApp.list.sortName", "Name (A–Z)") },
                                ]}
                            />
                        )}
                    </FilterGrid>
                    <FilterChips
                        multiple
                        options={[
                            { value: "openNow", label: t("business.hours.openNow", "Open now") },
                            ...(dishes ? [] : [{ value: "onMap", label: t("restaurantApp.list.onMap", "On the map") }]),
                        ]}
                        value={flags.filter((key) => applied[key])}
                        onChange={(values) => apply(Object.fromEntries(flags.map((key) => [key, values.includes(key) ? "true" : ""])))}
                    />
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", mt: 3, mb: 2, gap: 1, flexWrap: "wrap" }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.2rem", md: "1.45rem" } }}>
                        {savedOnly
                            ? t("restaurantApp.saved.title", "Saved restaurants")
                            : dishes
                              ? applied.q
                                  ? t("restaurantApp.list.dishesFor", "Dishes for “{{q}}”", { q: applied.q })
                                  : t("restaurantApp.list.tabDishes", "Dishes")
                              : applied.cuisine
                                ? cuisineLabel(t, applied.cuisine)
                                : t("restaurantApp.list.title", "Snacks and restaurants")}
                    </Typography>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Typography variant="body2" sx={{ color: "neutral.500" }}>
                            {dishes ? t("restaurantApp.list.dishCount", "{{count}} dishes", { count: pagination.total || 0 }) : t("restaurantApp.list.count", "{{count}} restaurants", { count: pagination.total || 0 })}
                        </Typography>
                        {!savedOnly && (
                            <Button size="small" variant="outlined" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate(mapLink)} sx={outlinedSx}>
                                {t("restaurantApp.list.onMap", "On the map")}
                            </Button>
                        )}
                    </Stack>
                </Stack>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                {dishes ? (
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" }, gap: 1.5 }}>
                        {loading ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={110} sx={{ borderRadius: 3 }} />) : items.map((dish) => <DishCard key={`${dish.restaurant.id}-${dish.id}`} dish={dish} restaurant={dish.restaurant} />)}
                    </Box>
                ) : (
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
                        {loading ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={300} sx={{ borderRadius: 4 }} />) : items.map((restaurant) => <RestaurantCard key={restaurant.id} restaurant={restaurant} />)}
                    </Box>
                )}

                {!loading && !error && items.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>
                            {savedOnly
                                ? t("restaurantApp.saved.empty", "No saved restaurant yet")
                                : dishes && !applied.q
                                  ? t("restaurantApp.list.dishHint", "Type a dish to compare its prices")
                                  : t("restaurantApp.list.empty", "Nothing matches these filters")}
                        </Typography>
                        <Typography>
                            {savedOnly ? t("restaurantApp.saved.emptyHint", "Tap the bookmark on a restaurant to keep it here.") : t("restaurantApp.list.emptyHint", "Try another word or another city, or look around you on the map.")}
                        </Typography>
                        <Button variant="contained" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate(savedOnly ? "/restaurants" : "/restaurants/map")} sx={{ mt: 1, ...filledSx }}>
                            {savedOnly ? t("restaurantApp.saved.browse", "Find a restaurant") : t("restaurantApp.banner.map", "Search on the map")}
                        </Button>
                    </Stack>
                )}

                {pagination.totalPages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination count={pagination.totalPages} page={Math.min(page, pagination.totalPages)} onChange={changePage} shape="rounded" sx={{ "& .Mui-selected": { bgcolor: `${COLOR} !important`, color: "#fff" } }} />
                    </Stack>
                )}
            </Box>
        </Box>
    );
}
