// src/Apps/Driver/Profile/FavoriteDriversList.jsx
// My favourite taxi drivers (the heart on a driver's card or page): their
// cards, online first, with "Ask this driver" (the request goes to him only).
// Used by /driver/favorites and the "Favourite drivers" tab of My profile.
// API: GET /api/driver/drivers?favorites=true

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";

import axiosInstance from "../../../api/axiosInstance";
import DriverCard from "../Components/DriverCard";

export default function FavoriteDriversList({ onCount }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [drivers, setDrivers] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/driver/drivers", { params: { favorites: "true", limit: 50, sort: "online" } });
            setDrivers(data.drivers || []);
            onCount?.(data.pagination?.total ?? (data.drivers || []).length);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.favorites.loadFailed", "Unable to load your favourite drivers."));
            setDrivers([]);
        }
    }, [t, onCount]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    // Removed with the heart: it leaves the list.
    const removed = (driverId) => (isFavorite) => {
        if (isFavorite) return;
        setDrivers((current) => {
            const next = (current || []).filter((driver) => driver.id !== driverId);
            onCount?.(next.length);
            return next;
        });
    };

    if (error) return <Alert severity="error">{error}</Alert>;

    if (!drivers) {
        return (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: 2 }}>
                {Array.from({ length: 3 }, (_, index) => (
                    <Skeleton key={index} variant="rounded" height={300} sx={{ borderRadius: 4 }} />
                ))}
            </Box>
        );
    }

    if (!drivers.length) {
        return (
            <Stack spacing={1.25} sx={{ alignItems: "center", textAlign: "center", py: 6, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3 }}>
                <FavoriteBorderRoundedIcon sx={{ fontSize: 48, color: "#E11D48" }} />
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    {t("driverApp.favorites.emptyTitle", "No favourite driver yet")}
                </Typography>
                <Typography sx={{ color: "text.secondary", maxWidth: 480 }}>
                    {t("driverApp.favorites.emptyText", "Tap the heart on a taxi driver you liked: you will find him here and can ask him directly next time.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <Button variant="contained" startIcon={<SearchRoundedIcon />} onClick={() => navigate("/driver")}>
                        {t("driverApp.favorites.find", "Find taxi drivers")}
                    </Button>
                    <Button variant="outlined" startIcon={<NearMeRoundedIcon />} onClick={() => navigate("/driver/map")}>
                        {t("driverApp.nav.map", "Taxis on the map")}
                    </Button>
                </Stack>
            </Stack>
        );
    }

    return (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
            {drivers.map((driver) => (
                <DriverCard
                    key={driver.id}
                    driver={driver}
                    onClick={() => navigate(`/driver/${driver.id}`)}
                    onFavoriteChange={removed(driver.id)}
                    footer={
                        <Box sx={{ p: 1.5, pt: 0 }}>
                            <Button
                                fullWidth
                                variant="contained"
                                startIcon={<NearMeRoundedIcon />}
                                onClick={() => navigate(`/driver/request?driver=${driver.id}`)}
                                sx={{ bgcolor: "#FACC15", color: "#111827", fontWeight: 800, "&:hover": { bgcolor: "#EAB308" } }}
                            >
                                {t("driverApp.details.ask", "Ask this driver")}
                            </Button>
                        </Box>
                    }
                />
            ))}
        </Box>
    );
}
