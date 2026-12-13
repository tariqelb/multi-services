// src/Apps/Transporter/Trips/TripsPage.jsx
//
// /transporter/trips — return trips: transporters going between cities with
// free space (often the way back, empty). Filters kept in the address
// (?from=Casablanca&to=Agadir&date=2026-12-15&around=1). Book a place or call;
// "Alert me" keeps the route and tells the client of the next trips.
// API: GET /api/transporter/trips, POST /api/transporter/trips/alerts

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, Pagination, Skeleton, Snackbar, Stack, TextField, Typography } from "@mui/material";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import { SERVICES, VEHICLE_TYPES, cityName, langOf, serviceLabel, vehicleLabel } from "../transporterFormat";
import TripCard from "./TripCard";

const PAGE_SIZE = 12;
const KEYS = ["from", "to", "date", "around", "vehicleType", "category", "minKg", "available", "sort"];
const read = (params) => Object.fromEntries(KEYS.map((key) => [key, params.get(key) || ""]));
const WEIGHTS = [20, 50, 100, 300, 1000, 3000];

function TripsBanner() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Box
            component="section"
            sx={{
                position: "relative",
                px: { xs: 2, sm: 3, md: 4 },
                py: { xs: 3, md: 4.5 },
                overflow: "hidden",
                color: "#fff",
                background: "radial-gradient(circle at 85% 20%, rgba(250,204,21,0.35) 0, rgba(250,204,21,0) 40%), linear-gradient(135deg, #0F172A 0%, #164E63 55%, #0E7490 100%)",
            }}
        >
            <RouteRoundedIcon aria-hidden sx={{ position: "absolute", insetInlineEnd: { xs: -30, md: 30 }, bottom: { xs: -30, md: -40 }, fontSize: { xs: 180, md: 260 }, color: "rgba(250,204,21,0.16)" }} />
            <Box sx={{ position: "relative", maxWidth: 760 }}>
                <Chip icon={<SwapHorizRoundedIcon />} label={t("transporterApp.trips.badge", "Return trips")} size="small" sx={{ mb: 1.5, color: "#fff", bgcolor: "rgba(255,255,255,0.16)", fontWeight: 700, "& .MuiChip-icon": { color: "#FACC15" } }} />
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, lineHeight: 1.25, fontSize: { xs: "1.4rem", sm: "1.8rem", md: "2.1rem" } }}>
                    {t("transporterApp.trips.bannerTitle", "A Truck Goes Your Way? Send Your Things for Less")}
                </Typography>
                <Typography sx={{ mt: 1, color: "rgba(255,255,255,0.86)", fontSize: { xs: "0.92rem", md: "1rem" } }}>
                    {t("transporterApp.trips.bannerText", "Trucks and vans often come back empty. Their drivers post the date and the free space: book a part of it or call them.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mt: 2.25 }}>
                    <Button variant="contained" size="large" startIcon={<AddRoadRoundedIcon />} onClick={() => navigate("/transporter/trips/new")} sx={{ bgcolor: "#FACC15", color: "#0F172A", fontWeight: 800, "&:hover": { bgcolor: "#EAB308" } }}>
                        {t("transporterApp.trips.post", "Post a return trip")}
                    </Button>
                    <Button
                        variant="outlined"
                        size="large"
                        startIcon={<ConfirmationNumberOutlinedIcon />}
                        onClick={() => navigate("/transporter/bookings")}
                        sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.6)", fontWeight: 700, "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" } }}
                    >
                        {t("transporterApp.nav.bookings", "My bookings")}
                    </Button>
                </Stack>
            </Box>
        </Box>
    );
}

export default function TripsPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const queryString = params.toString();
    const applied = read(params);
    const page = Math.max(1, Number(params.get("page")) || 1);
    const [data, setData] = useState({ trips: [], pagination: { total: 0, totalPages: 1 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [toast, setToast] = useState("");
    const listRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setError("");
                const response = await axiosInstance.get("/transporter/trips", { params: { ...Object.fromEntries(new URLSearchParams(queryString)), limit: PAGE_SIZE } });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("transporterApp.trips.loadFailed", "Unable to load the trips."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryString, t]);

    const apply = (patch) => {
        const next = new URLSearchParams();
        const values = { ...applied, ...patch };
        if (!values.date) values.around = "";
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
    const saveAlert = async () => {
        try {
            await axiosInstance.post("/transporter/trips/alerts", { fromCity: applied.from, toCity: applied.to });
            setToast(t("transporterApp.trips.alertSaved", "Alert saved: you will be told of the next trips on this route."));
        } catch (requestError) {
            setToast(requestError.response?.data?.message || t("transporterApp.trips.alertFailed", "Unable to save your alert."));
        }
    };

    const cityPicker = (key, label) => (
        <Autocomplete
            size="small"
            options={moroccanCities}
            value={moroccanCities.find((city) => city.en === applied[key]) || null}
            onChange={(_, option) => apply({ [key]: option?.en || "" })}
            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
            isOptionEqualToValue={(option, value) => option.en === value.en}
            renderInput={(props) => <TextField {...props} label={label} sx={filterFieldSx} />}
        />
    );
    const activeCount = KEYS.filter((key) => key !== "sort" && applied[key]).length;
    const { trips, pagination } = data;
    const routeChosen = Boolean(applied.from || applied.to);
    const routeText = [applied.from ? cityName(applied.from, lang) : t("transporterApp.trips.anyCity", "any city"), applied.to ? cityName(applied.to, lang) : t("transporterApp.trips.anyCity", "any city")].join(" → ");

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            <TripsBanner />
            <Box ref={listRef} sx={{ ...pagePaddingSx, scrollMarginTop: 80 }}>
                <FilterPanel title={t("transporterApp.trips.filters", "Find a trip on your way")} activeCount={activeCount} onClear={() => setParams({})} clearLabel={t("transporterApp.list.clear", "Clear")}>
                    <FilterGrid min={190}>
                        {cityPicker("from", t("transporterApp.trips.from", "From"))}
                        {cityPicker("to", t("transporterApp.trips.to", "To"))}
                        <TextField
                            size="small"
                            type="date"
                            label={t("transporterApp.trips.date", "Date")}
                            value={applied.date}
                            onChange={(event) => apply({ date: event.target.value })}
                            slotProps={{ inputLabel: { shrink: true } }}
                            sx={filterFieldSx}
                        />
                        <FilterSelect
                            label={t("transporterApp.list.service", "To move")}
                            value={applied.category}
                            onChange={(value) => apply({ category: value })}
                            options={[{ value: "", label: t("transporterApp.list.any", "Any") }, ...SERVICES.filter((item) => item.value !== "other").map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("transporterApp.trips.minKg", "Free space at least")}
                            value={applied.minKg}
                            onChange={(value) => apply({ minKg: value })}
                            options={[{ value: "", label: t("transporterApp.list.any", "Any") }, ...WEIGHTS.map((value) => ({ value: String(value), label: value >= 1000 ? `${value / 1000} t` : `${value} kg` }))]}
                        />
                        <FilterSelect
                            label={t("transporterApp.list.vehicle", "Vehicle")}
                            value={applied.vehicleType}
                            onChange={(value) => apply({ vehicleType: value })}
                            options={[{ value: "", label: t("transporterApp.list.any", "Any") }, ...VEHICLE_TYPES.map((item) => ({ value: item.value, label: vehicleLabel(t, item.value) }))]}
                        />
                        <FilterSelect
                            label={t("transporterApp.list.sort", "Sort by")}
                            value={applied.sort || "date"}
                            onChange={(value) => apply({ sort: value === "date" ? "" : value })}
                            options={[
                                { value: "date", label: t("transporterApp.trips.sortDate", "Soonest") },
                                { value: "space", label: t("transporterApp.trips.sortSpace", "Most free space") },
                                { value: "newest", label: t("transporterApp.list.sortNewest", "Newest") },
                            ]}
                        />
                    </FilterGrid>
                    {applied.date && (
                        <FilterChips
                            options={[
                                { value: "", label: t("transporterApp.trips.exactDay", "That day") },
                                { value: "1", label: t("transporterApp.trips.around", "± {{count}} day(s)", { count: 1 }) },
                                { value: "3", label: t("transporterApp.trips.around", "± {{count}} day(s)", { count: 3 }) },
                            ]}
                            value={applied.around}
                            onChange={(value) => apply({ around: value })}
                        />
                    )}
                    <FilterChips multiple options={[{ value: "available", label: t("transporterApp.trips.onlyFree", "Only trips with space") }]} value={applied.available ? ["available"] : []} onChange={(values) => apply({ available: values.includes("available") ? "true" : "" })} />
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mt: 3, mb: 2, gap: 1, flexWrap: "wrap" }}>
                    <Box>
                        <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.2rem", md: "1.45rem" } }}>{t("transporterApp.trips.title", "Return trips")}</Typography>
                        <Typography variant="body2" sx={{ color: "neutral.500" }}>{t("transporterApp.trips.count", "{{count}} trips", { count: pagination.total || 0 })}</Typography>
                    </Box>
                    {routeChosen && (
                        <Button variant="outlined" startIcon={<NotificationsActiveRoundedIcon />} onClick={saveAlert}>
                            {t("transporterApp.trips.alertMe", "Alert me: {{route}}", { route: routeText })}
                        </Button>
                    )}
                </Stack>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
                    {loading
                        ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={210} sx={{ borderRadius: 4 }} />)
                        : trips.map((trip) => <TripCard key={trip.id} trip={trip} onClick={() => navigate(`/transporter/trips/${trip.id}`)} />)}
                </Box>

                {!loading && !error && trips.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 7, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>{t("transporterApp.trips.empty", "No trip on this way for now")}</Typography>
                        <Typography sx={{ maxWidth: 520 }}>
                            {t("transporterApp.trips.emptyHint", "Save an alert to be told as soon as a transporter posts this route, or post a request: transporters send you their price.")}
                        </Typography>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
                            {routeChosen && (
                                <Button variant="contained" startIcon={<NotificationsActiveRoundedIcon />} onClick={saveAlert}>
                                    {t("transporterApp.trips.alertRoute", "Alert me for this route")}
                                </Button>
                            )}
                            <Button variant={routeChosen ? "outlined" : "contained"} startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/transporter/request")}>
                                {t("transporterApp.banner.request", "Post a transport request")}
                            </Button>
                        </Stack>
                    </Stack>
                )}

                {pagination.totalPages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination count={pagination.totalPages} page={Math.min(page, pagination.totalPages)} onChange={changePage} color="primary" shape="rounded" />
                    </Stack>
                )}
            </Box>
            <Snackbar open={Boolean(toast)} autoHideDuration={5000} onClose={() => setToast("")} message={toast} anchorOrigin={{ vertical: "bottom", horizontal: "center" }} />
        </Box>
    );
}
