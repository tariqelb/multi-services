// src/Apps/Transporter/Trips/TripRoute.jsx
// "Casablanca → Marrakech → Agadir": the cities of a return trip, the ends in bold.

import { Stack, Typography } from "@mui/material";
import EastRoundedIcon from "@mui/icons-material/EastRounded";
import { useTranslation } from "react-i18next";

import { cityName, langOf, routeCities } from "../transporterFormat";

export default function TripRoute({ trip, size = "1.1rem", wrap = false }) {
    const { i18n } = useTranslation();
    const lang = langOf(i18n);
    const cities = routeCities(trip);
    const rtl = i18n.dir?.() === "rtl";
    return (
        <Stack direction="row" spacing={0.5} useFlexGap sx={{ alignItems: "center", minWidth: 0, flexWrap: wrap ? "wrap" : "nowrap", overflow: "hidden" }}>
            {cities.map((city, index) => {
                const end = index === 0 || index === cities.length - 1;
                return (
                    <Stack key={`${city}-${index}`} direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0, flexShrink: end ? 0 : 1 }}>
                        {index > 0 && <EastRoundedIcon sx={{ fontSize: end ? 20 : 16, color: "text.secondary", transform: rtl ? "scaleX(-1)" : "none" }} />}
                        <Typography noWrap sx={{ fontWeight: end ? 900 : 600, fontSize: end ? size : "0.9rem", color: end ? "text.primary" : "text.secondary" }}>
                            {cityName(city, lang)}
                        </Typography>
                    </Stack>
                );
            })}
        </Stack>
    );
}
