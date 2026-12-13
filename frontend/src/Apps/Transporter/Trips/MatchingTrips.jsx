// src/Apps/Transporter/Trips/MatchingTrips.jsx
// "Trucks going your way": return trips that fit a city to city request
// (same way, around its date). Shown on the client's open request.
// API: GET /api/transporter/trips?from&to&date&around=3&available=true

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";

import axiosInstance from "../../../api/axiosInstance";
import TripCard from "./TripCard";

const dayOf = (value) => {
    if (!value) return "";
    const date = new Date(value);
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export default function MatchingTrips({ from, to, date = null, limit = 3, sx }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [trips, setTrips] = useState([]);
    const [total, setTotal] = useState(0);
    const day = dayOf(date);

    useEffect(() => {
        if (!from || !to) return undefined;
        let cancelled = false;
        axiosInstance
            .get("/transporter/trips", { params: { from, to, date: day || undefined, around: day ? 3 : undefined, available: "true", limit } })
            .then(({ data }) => {
                if (cancelled) return;
                setTrips(data.trips || []);
                setTotal(data.pagination?.total || 0);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [from, to, day, limit]);

    if (!trips.length) return null;
    const query = new URLSearchParams({ from, to, ...(day ? { date: day, around: "3" } : {}) }).toString();
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", borderColor: "#FACC15", bgcolor: "tint.FFFBEB", ...sx }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                <SwapHorizRoundedIcon sx={{ color: "#CA8A04" }} />
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{t("transporterApp.trips.matchTitle", "Trucks going your way")}</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                {t("transporterApp.trips.matchHint", "These transporters already go this way with free space: often cheaper. Book a place or call them.")}
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "repeat(auto-fill, minmax(260px, 1fr))" }, gap: 1.5 }}>
                {trips.map((trip) => <TripCard key={trip.id} trip={trip} onClick={() => navigate(`/transporter/trips/${trip.id}`)} />)}
            </Box>
            {total > trips.length && (
                <Button sx={{ mt: 1.5 }} onClick={() => navigate(`/transporter/trips?${query}`)}>
                    {t("transporterApp.trips.seeAll", "See all {{count}} trips", { count: total })}
                </Button>
            )}
        </Paper>
    );
}
