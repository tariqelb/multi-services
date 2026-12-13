// src/Apps/Transporter/Trips/SpaceBar.jsx
// Free space of a trip: a bar of what is already booked and "800 kg left".

import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";

import { kg, langOf, spaceText } from "../transporterFormat";

export default function SpaceBar({ trip, showTotal = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const share = Math.round((trip.bookedShare || 0) * 100);
    const full = trip.status === "full" || share >= 100;
    return (
        <Box>
            <Stack direction="row" sx={{ justifyContent: "space-between", mb: 0.5, gap: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 700, color: full ? "tintText.B45309" : "tintText.166534" }}>
                    {full ? t("transporterApp.trips.status.full", "Full") : spaceText(t, trip, lang)}
                </Typography>
                {showTotal && trip.capacityKg ? (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {t("transporterApp.trips.ofTotal", "of {{value}} free", { value: kg(t, trip.capacityKg, lang) })}
                    </Typography>
                ) : null}
            </Stack>
            {trip.capacityKg ? (
                <LinearProgress
                    variant="determinate"
                    value={Math.min(100, share)}
                    aria-label={t("transporterApp.trips.booked", "Booked")}
                    sx={{ height: 8, borderRadius: 4, bgcolor: "tint.DCFCE7", "& .MuiLinearProgress-bar": { borderRadius: 4, bgcolor: full ? "#D97706" : "#16A34A" } }}
                />
            ) : null}
        </Box>
    );
}
