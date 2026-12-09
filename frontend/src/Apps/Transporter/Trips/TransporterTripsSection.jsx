// src/Apps/Transporter/Trips/TransporterTripsSection.jsx
// "Return trips" of one transporter (on his page): his upcoming trips with
// free space. Nothing when he has none (the owner sees a "post one" button).
// API: GET /api/transporter/trips/by/:transporterId

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";

import axiosInstance from "../../../api/axiosInstance";
import TripCard from "./TripCard";

export default function TransporterTripsSection({ transporterId, isOwner = false }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [trips, setTrips] = useState([]);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/transporter/trips/by/${transporterId}`)
            .then(({ data }) => !cancelled && setTrips(data.trips || []))
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [transporterId]);

    if (!trips.length && !isOwner) return null;
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                <SwapHorizRoundedIcon sx={{ color: "#CA8A04" }} />
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{t("transporterApp.trips.profileTitle", "Return trips with free space")}</Typography>
                {isOwner && (
                    <Button size="small" startIcon={<AddRoadRoundedIcon />} onClick={() => navigate("/transporter/trips/new")}>
                        {t("transporterApp.trips.post", "Post a return trip")}
                    </Button>
                )}
            </Stack>
            {trips.length ? (
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" }, gap: 1.5 }}>
                    {trips.map((trip) => <TripCard key={trip.id} trip={trip} onClick={() => navigate(`/transporter/trips/${trip.id}`)} />)}
                </Box>
            ) : (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("transporterApp.trips.profileEmpty", "No trip posted. Coming back empty from a city? Post it: clients going that way book the space.")}</Typography>
            )}
        </Paper>
    );
}
