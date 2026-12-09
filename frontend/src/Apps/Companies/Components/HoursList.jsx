// src/Apps/Companies/Components/HoursList.jsx
// Opening hours of a branch, Monday first; today in bold.

import { useTranslation } from "react-i18next";
import { Stack, Typography } from "@mui/material";

import { dayLabel, hoursByDay } from "../companyFormat";

export default function HoursList({ hours = [] }) {
    const { t } = useTranslation();
    const today = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Casablanca", weekday: "short" }).format(new Date()));
    if (!hours.length) return <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("companyApp.hours.none", "Opening hours not given.")}</Typography>;
    return (
        <Stack spacing={0.5}>
            {hoursByDay(hours).map(({ day, ranges }) => (
                <Stack key={day} direction="row" sx={{ justifyContent: "space-between", gap: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: day === today ? 800 : 500 }}>{dayLabel(t, day)}</Typography>
                    <Typography variant="body2" dir="ltr" sx={{ fontWeight: day === today ? 800 : 500, color: ranges.length ? "text.primary" : "text.secondary" }}>
                        {ranges.length ? ranges.join(", ") : t("companyApp.hours.closed", "Closed")}
                    </Typography>
                </Stack>
            ))}
        </Stack>
    );
}
