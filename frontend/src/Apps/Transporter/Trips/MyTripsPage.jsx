// src/Apps/Transporter/Trips/MyTripsPage.jsx
// /transporter/my-trips — the return trips I posted: on (with the bookings
// waiting for my answer) and past. Live: a new booking refreshes it.
// API: GET /api/transporter/trips/mine?tab=active|past

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import useTransporterLive from "../useTransporterLive";
import TripCard from "./TripCard";

export default function MyTripsPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [tab, setTab] = useState("active");
    const [trips, setTrips] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/transporter/trips/mine", { params: { tab } });
            setTrips(data.trips);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.trips.loadFailed", "Unable to load the trips."));
            setTrips([]);
        }
    }, [tab, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useTransporterLive(() => load(), { match: (payload) => String(payload.type || "").startsWith("booking:") || String(payload.type || "").startsWith("trip:") });

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1100, mx: "auto" }}>
            <PageHeader
                icon={<RouteRoundedIcon />}
                title={t("transporterApp.nav.myTrips", "My return trips")}
                subtitle={t("transporterApp.trips.mineSubtitle", "Your trips with free space, the bookings to answer and the ones you accepted.")}
                action={<Button variant="contained" startIcon={<AddRoadRoundedIcon />} onClick={() => navigate("/transporter/trips/new")}>{t("transporterApp.trips.post", "Post a return trip")}</Button>}
            />
            <Tabs value={tab} onChange={(_, value) => (setTrips(null), setTab(value))} sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="active" label={t("transporterApp.trips.tabActive", "On")} />
                <Tab value="past" label={t("transporterApp.trips.tabPast", "Past and cancelled")} />
            </Tabs>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: 2 }}>
                {!trips
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={190} sx={{ borderRadius: 4 }} />)
                    : trips.map((trip) => <TripCard key={trip.id} trip={trip} onClick={() => navigate(`/transporter/trips/${trip.id}`)} />)}
            </Box>
            {trips && !trips.length && (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 6, color: "text.secondary" }}>
                    <Typography sx={{ maxWidth: 520 }}>
                        {tab === "active"
                            ? t("transporterApp.trips.mineEmpty", "Coming back empty from a city? Post the date and the free space: clients going that way book it.")
                            : t("transporterApp.myRequests.empty", "Nothing here.")}
                    </Typography>
                    {tab === "active" && (
                        <Button variant="outlined" startIcon={<AddRoadRoundedIcon />} onClick={() => navigate("/transporter/trips/new")}>
                            {t("transporterApp.trips.post", "Post a return trip")}
                        </Button>
                    )}
                </Stack>
            )}
        </Box>
    );
}
