// src/Apps/Driver/Trips/TripsPage.jsx
//
// /driver/trips — shared city to city trips posted by taxi drivers.
//   ?tab=find (default): search by departure city, destination, date
//   ?tab=joined: trips I joined   ?tab=mine: trips I drive (drivers)

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Pagination, Skeleton, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import ForkRightRoundedIcon from "@mui/icons-material/ForkRightRounded";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterGrid, FilterPanel, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import useDriverLive from "../useDriverLive";
import { langOf } from "../driverFormat";
import TripCard from "./TripCard";

export default function TripsPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = ["joined", "mine"].includes(params.get("tab")) ? params.get("tab") : "find";
    const from = params.get("from") || "";
    const to = params.get("to") || "";
    const date = params.get("date") || "";
    const page = Math.max(1, Number(params.get("page")) || 1);

    const [trips, setTrips] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            setError("");
            if (tab === "find") {
                const { data } = await axiosInstance.get("/driver/trips", { params: { from, to, date, page, limit: 12 } });
                setTrips(data.trips);
                setTotalPages(data.pagination.totalPages);
            } else {
                const { data } = await axiosInstance.get(tab === "mine" ? "/driver/trips/mine" : "/driver/trips/joined");
                setTrips(data.trips);
                setTotalPages(1);
            }
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.trips.error", "Unable to load the trips."));
        } finally {
            setLoading(false);
        }
    }, [tab, from, to, date, page, t]);

    useEffect(() => {
        (async () => {
            setLoading(true);
            await load();
        })();
    }, [load]);
    useDriverLive(load, { match: (payload) => Boolean(payload.tripId) });

    const update = (patch) => {
        const next = new URLSearchParams(params);
        Object.entries(patch).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
        if (!("page" in patch)) next.delete("page");
        setParams(next);
    };
    const cityPicker = (key, value, label) => (
        <Autocomplete
            size="small"
            options={moroccanCities}
            value={moroccanCities.find((city) => city.en === value) || null}
            onChange={(_, option) => update({ [key]: option?.en || "" })}
            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
            isOptionEqualToValue={(option, other) => option.en === other.en}
            renderInput={(props) => <TextField {...props} label={label} sx={filterFieldSx} />}
        />
    );

    return (
        <Box component="main" sx={{ ...pagePaddingSx }}>
            <PageHeader
                icon={<ForkRightRoundedIcon />}
                title={t("driverApp.trips.title", "Shared city to city trips")}
                subtitle={t("driverApp.trips.subtitle", "Taxi drivers post their trips with a price per person: join one and share the taxi with other travellers.")}
                action={<Button variant="contained" startIcon={<AddRoadRoundedIcon />} onClick={() => navigate("/driver/trips/new")}>{t("driverApp.trips.post", "Post a trip")}</Button>}
            />
            <Tabs value={tab} onChange={(_, value) => setParams(value === "find" ? {} : { tab: value })} sx={{ mb: 2 }} variant="scrollable" allowScrollButtonsMobile>
                <Tab value="find" label={t("driverApp.trips.tabFind", "Find a trip")} />
                <Tab value="joined" label={t("driverApp.trips.tabJoined", "My bookings")} />
                <Tab value="mine" label={t("driverApp.trips.tabMine", "Trips I drive")} />
            </Tabs>

            {tab === "find" && (
                <FilterPanel title={t("driverApp.trips.search", "Where are you going?")} activeCount={[from, to, date].filter(Boolean).length} onClear={() => setParams({})} clearLabel={t("driverApp.list.clear", "Clear")}>
                    <FilterGrid min={190}>
                        {cityPicker("from", from, t("driverApp.trips.from", "From"))}
                        {cityPicker("to", to, t("driverApp.trips.to", "To"))}
                        <TextField size="small" type="date" label={t("driverApp.trips.date", "Date")} value={date} onChange={(event) => update({ date: event.target.value })} InputLabelProps={{ shrink: true }} sx={filterFieldSx} />
                    </FilterGrid>
                </FilterPanel>
            )}

            {error && <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>}

            <Box sx={{ mt: 2.5, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: 2 }}>
                {loading
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={170} sx={{ borderRadius: 4 }} />)
                    : trips.map((trip) => <TripCard key={trip.id} trip={trip} onClick={() => navigate(`/driver/trips/${trip.id}`)} />)}
            </Box>

            {!loading && !trips.length && (
                <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                    <Typography variant="h6" sx={{ color: "text.primary" }}>
                        {tab === "find" ? t("driverApp.trips.empty", "No trip found") : tab === "joined" ? t("driverApp.trips.emptyJoined", "You have not booked a trip yet") : t("driverApp.trips.emptyMine", "You have not posted a trip yet")}
                    </Typography>
                    {tab === "find" && (
                        <>
                            <Typography>{t("driverApp.trips.emptyHint", "Ask for a taxi to that city instead: drivers will send you a price for the whole taxi.")}</Typography>
                            <Button variant="contained" onClick={() => navigate("/driver/request")}>{t("driverApp.banner.ask", "Ask for a taxi")}</Button>
                        </>
                    )}
                    {tab === "mine" && <Button variant="contained" onClick={() => navigate("/driver/trips/new")}>{t("driverApp.trips.post", "Post a trip")}</Button>}
                </Stack>
            )}

            {totalPages > 1 && (
                <Stack sx={{ alignItems: "center", mt: 4 }}>
                    <Pagination count={totalPages} page={Math.min(page, totalPages)} onChange={(_, value) => update({ page: value > 1 ? String(value) : "" })} color="primary" shape="rounded" />
                </Stack>
            )}
        </Box>
    );
}
