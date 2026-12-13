// src/Apps/Driver/Profile/DriverStats.jsx
// A taxi driver's own figures: earnings and rides (today, 7 days, 30 days,
// total), prices accepted, rating, and the last 14 days.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Paper, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";

import axiosInstance from "../../../api/axiosInstance";
import { formatNumber, langOf, money } from "../driverFormat";

function Tile({ label, value, caption }) {
    return (
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: "14px" }}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>{label}</Typography>
            <Typography sx={{ fontWeight: 900, fontSize: "1.3rem", lineHeight: 1.3 }}>{value}</Typography>
            {caption && <Typography variant="caption" sx={{ color: "text.secondary" }}>{caption}</Typography>}
        </Paper>
    );
}

export default function DriverStats() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [stats, setStats] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/driver/me/stats")
            .then(({ data }) => !cancelled && setStats(data.stats))
            .catch(() => !cancelled && setFailed(true));
        return () => {
            cancelled = true;
        };
    }, []);

    if (failed) return null;
    if (!stats) return <Skeleton variant="rounded" height={220} sx={{ borderRadius: 4, mb: 2.5 }} />;

    const rides = (count) => t("driverApp.rating.rides", "{{count}} rides", { count });
    const max = Math.max(1, ...stats.days.map((day) => day.earnings));

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", mb: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                <InsightsRoundedIcon color="primary" />
                <Typography sx={{ fontWeight: 800 }}>{t("driverApp.stats.title", "My activity")}</Typography>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.25 }}>
                <Tile label={t("driverApp.stats.today", "Today")} value={money(t, stats.today.earnings, lang)} caption={rides(stats.today.rides)} />
                <Tile label={t("driverApp.stats.week", "Last 7 days")} value={money(t, stats.week.earnings, lang)} caption={rides(stats.week.rides)} />
                <Tile label={t("driverApp.stats.month", "Last 30 days")} value={money(t, stats.month.earnings, lang)} caption={rides(stats.month.rides)} />
                <Tile
                    label={t("driverApp.stats.total", "Since the start")}
                    value={money(t, stats.total.earnings, lang)}
                    caption={`${rides(stats.total.rides)} · ${t("driverApp.stats.trips", "{{count}} shared trips", { count: stats.total.trips })}`}
                />
                <Tile
                    label={t("driverApp.stats.accepted", "Prices accepted")}
                    value={stats.offers.acceptRate === null ? "—" : `${stats.offers.acceptRate} %`}
                    caption={t("driverApp.stats.sent", "{{count}} prices sent", { count: stats.offers.sent })}
                />
                <Tile label={t("driverApp.stats.averagePrice", "Average ride")} value={stats.averagePrice === null ? "—" : money(t, stats.averagePrice, lang)} />
                <Tile
                    label={t("driverApp.stats.rating", "Rating")}
                    value={stats.rating.count ? `★ ${stats.rating.average.toFixed(1)}` : "—"}
                    caption={t("driverApp.reviews.count", "{{count}} ratings", { count: stats.rating.count })}
                />
                <Tile label={t("driverApp.stats.cancelled", "Rides I cancelled")} value={formatNumber(stats.cancelledByMe, lang)} />
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 1 }}>{t("driverApp.stats.chart", "Earnings of the last 14 days")}</Typography>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "flex-end", height: 110 }} dir="ltr">
                {stats.days.map((day) => (
                    <Tooltip key={day.date} title={`${day.date} · ${money(t, day.earnings, lang)} · ${rides(day.rides)}`}>
                        <Box sx={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}>
                            <Box sx={{ width: "100%", height: `${Math.max(3, (day.earnings / max) * 100)}%`, borderRadius: "6px 6px 2px 2px", bgcolor: day.earnings ? "#FACC15" : "neutral.200" }} />
                        </Box>
                    </Tooltip>
                ))}
            </Stack>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                {t("driverApp.stats.note", "From the prices of the rides you finished in the app (and your shared trips). Paid in cash: the app does not take a commission.")}
            </Typography>
        </Paper>
    );
}
