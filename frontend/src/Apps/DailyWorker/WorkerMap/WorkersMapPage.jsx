// src/Apps/DailyWorker/WorkerMap/WorkersMapPage.jsx
// /daily-worker/map — daily workers on a map (same page layout as /vehicles/map):
// workers with a workshop / shop / garage (exact place) and workers who added
// the link of their area (approximate). One request; filters run in the browser.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import TravelExploreOutlinedIcon from "@mui/icons-material/TravelExploreOutlined";
import AddLocationAltOutlinedIcon from "@mui/icons-material/AddLocationAltOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { insideArea } from "../../../Components/MapArea/areaGeometry";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterGrid, FilterPanel, FilterSelect } from "../../../Components/ui/FilterKit";
import { cityName } from "../workerFormat";
import { langOf, tradeName, useWorkerOptions } from "../workerOptions";
import WorkerMap from "./WorkerMap";

const ALL = "all";
const DEFAULT_FILTERS = { trade: ALL, city: ALL, place: ALL, availability: ALL };

const sameCity = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
// "other" trades are told apart by what the worker typed.
const tradeKey = (offer) => (offer.trade === "other" ? `other:${String(offer.customTrade || "").trim().toLowerCase()}` : offer.trade);

export default function WorkersMapPage() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const lang = langOf(i18n);
    const { options } = useWorkerOptions();

    const [workers, setWorkers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [filters, setFilters] = useState(DEFAULT_FILTERS);
    // Search area drawn on the map or "near me" (see Components/MapArea).
    const [area, setArea] = useState(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const { data } = await axiosInstance.get("/workers/map");
                if (!cancelled) setWorkers(Array.isArray(data?.workers) ? data.workers : []);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("workersApp.map.loadError", "Unable to load the workers map."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [t]);

    const set = (field, value) => setFilters((current) => ({ ...current, [field]: value }));

    // Trades and cities that have at least one worker on the map.
    const trades = useMemo(() => {
        const found = new Map();
        workers.forEach((worker) =>
            worker.trades.forEach((offer) => {
                const key = tradeKey(offer);
                if (!found.has(key)) found.set(key, { value: key, label: tradeName(options, offer, lang, t("workersApp.trade.other", "Other")) });
            }),
        );
        return [...found.values()].sort((a, b) => a.label.localeCompare(b.label));
    }, [workers, options, lang, t]);

    const cities = useMemo(
        () =>
            [...new Set(workers.map((worker) => worker.baseCity).filter(Boolean))]
                .map((name) => ({ value: name, label: cityName(name, lang) }))
                .sort((a, b) => a.label.localeCompare(b.label)),
        [workers, lang],
    );

    const shown = useMemo(
        () =>
            workers.filter((worker) => {
                if (!insideArea(worker.location, area)) return false;
                if (filters.trade !== ALL && !worker.trades.some((offer) => tradeKey(offer) === filters.trade)) return false;
                if (filters.city !== ALL && !sameCity(worker.baseCity, filters.city)) return false;
                if (filters.place !== ALL && worker.kind !== filters.place) return false;
                if (filters.availability === "now" && !worker.availableNow) return false;
                if (filters.availability === "night" && !worker.worksAtNight) return false;
                if (filters.availability === "urgent" && !worker.acceptsUrgent) return false;
                return true;
            }),
        [workers, filters, area],
    );

    const activeCount = Object.keys(DEFAULT_FILTERS).filter((key) => filters[key] !== DEFAULT_FILTERS[key]).length;
    const openWorker = useCallback((worker) => navigate(`/daily-worker/${worker.id}`), [navigate]);

    return (
        <Box className="find-map-page" sx={pagePaddingSx}>
            <PageHeader
                icon={<TravelExploreOutlinedIcon />}
                title={t("workersApp.map.title", "Find workers on the map")}
                subtitle={t("workersApp.map.subtitle", "Workshops, shops and garages, and the areas where workers are based. Hover a photo to preview the worker.")}
                action={
                    <Chip color="primary" variant="outlined" label={t("workersApp.map.count", "{{count}} on the map", { count: shown.length })} sx={{ fontWeight: 700 }} />
                }
                sx={{ mb: 0 }}
            />

            <FilterPanel activeCount={activeCount} onClear={() => setFilters(DEFAULT_FILTERS)} sx={{ mb: 0 }}>
                <FilterGrid min={180}>
                    <FilterSelect
                        label={t("workersApp.map.trade", "Trade")}
                        value={filters.trade}
                        onChange={(value) => set("trade", value)}
                        options={[{ value: ALL, label: t("workersApp.map.allTrades", "All trades") }, ...trades]}
                    />
                    <FilterSelect
                        label={t("workersApp.map.city", "City")}
                        value={filters.city}
                        onChange={(value) => set("city", value)}
                        options={[{ value: ALL, label: t("workersApp.map.allCities", "All Morocco") }, ...cities]}
                    />
                    <FilterSelect
                        label={t("workersApp.map.place", "Place")}
                        value={filters.place}
                        onChange={(value) => set("place", value)}
                        options={[
                            { value: ALL, label: t("workersApp.map.allPlaces", "Workshops and areas") },
                            { value: "workshop", label: t("workersApp.map.workshops", "Workshop, shop or garage") },
                            { value: "area", label: t("workersApp.map.areas", "Comes to you (area)") },
                        ]}
                    />
                    <FilterSelect
                        label={t("workersApp.map.availability", "Availability")}
                        value={filters.availability}
                        onChange={(value) => set("availability", value)}
                        options={[
                            { value: ALL, label: t("workersApp.map.anyTime", "Any time") },
                            { value: "now", label: t("workersApp.map.availableNow", "Available now") },
                            { value: "urgent", label: t("workersApp.map.urgent", "Accepts urgent jobs") },
                            { value: "night", label: t("workersApp.map.night", "Works at night") },
                        ]}
                    />
                </FilterGrid>
            </FilterPanel>

            {loading ? (
                <Box className="find-map-loading">
                    <CircularProgress />
                    <Typography sx={{ color: "text.secondary" }}>{t("workersApp.map.loading", "Loading workers...")}</Typography>
                </Box>
            ) : error ? (
                <Box className="find-map-message">
                    <Alert severity="error">{error}</Alert>
                </Box>
            ) : shown.length === 0 && !area ? (
                <Box className="find-map-message">
                    <Typography sx={{ fontWeight: 600 }}>{t("workersApp.map.emptyTitle", "No worker on the map")}</Typography>
                    <Typography sx={{ color: "text.secondary" }}>{t("workersApp.map.emptySubtitle", "Try another trade or city.")}</Typography>
                </Box>
            ) : (
                <WorkerMap workers={shown} area={area} onAreaChange={setArea} emptyText={t("workersApp.map.emptyArea", "No worker in this area. Draw a bigger area or clear it.")} options={options} onWorkerClick={openWorker} />
            )}

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between", mt: 2 }}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("workersApp.map.privacy", "Workers without a workshop appear on an approximate area, never on their exact address.")}
                </Typography>
                <Button component={RouterLink} to="/daily-worker/publish" size="small" startIcon={<AddLocationAltOutlinedIcon />} sx={{ flexShrink: 0 }}>
                    {t("workersApp.map.appear", "Appear on the map")}
                </Button>
            </Stack>
        </Box>
    );
}
