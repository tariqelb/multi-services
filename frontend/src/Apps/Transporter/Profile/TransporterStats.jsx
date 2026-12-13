// src/Apps/Transporter/Profile/TransporterStats.jsx
// A transporter's own figures, like "My activity" of a taxi driver: earnings
// and jobs (today, 7 days, 30 days, total), prices accepted, average job,
// rating, and the last 14 days.  API: GET /api/transporter/me/stats

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Paper, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";

import axiosInstance from "../../../api/axiosInstance";
import { formatNumber, langOf, money } from "../transporterFormat";

function Tile({ label, value, caption }) {
    return (
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: "14px", minWidth: 0 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>{label}</Typography>
            <Typography sx={{ fontWeight: 900, fontSize: "1.3rem", lineHeight: 1.3, overflowWrap: "anywhere" }}>{value}</Typography>
            {caption && <Typography variant="caption" sx={{ color: "text.secondary" }}>{caption}</Typography>}
        </Paper>
    );
}

export default function TransporterStats() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [stats, setStats] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/transporter/me/stats")
            .then(({ data }) => !cancelled && setStats(data.stats))
            .catch(() => !cancelled && setFailed(true));
        return () => {
            cancelled = true;
        };
    }, []);

    if (failed) return null;
    if (!stats) return <Skeleton variant="rounded" height={220} sx={{ borderRadius: 4 }} />;

    const jobs = (count) => t("transporterApp.rating.jobs", "{{count}} jobs", { count });
    const max = Math.max(1, ...stats.days.map((day) => day.earnings));

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                <InsightsRoundedIcon color="primary" />
                <Typography sx={{ fontWeight: 800 }}>{t("transporterApp.stats.title", "My activity")}</Typography>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.25 }}>
                <Tile label={t("transporterApp.stats.today", "Today")} value={money(t, stats.today.earnings, lang)} caption={jobs(stats.today.jobs)} />
                <Tile label={t("transporterApp.stats.week", "Last 7 days")} value={money(t, stats.week.earnings, lang)} caption={jobs(stats.week.jobs)} />
                <Tile label={t("transporterApp.stats.month", "Last 30 days")} value={money(t, stats.month.earnings, lang)} caption={jobs(stats.month.jobs)} />
                <Tile
                    label={t("transporterApp.stats.total", "Since the start")}
                    value={money(t, stats.total.earnings, lang)}
                    caption={`${jobs(stats.total.jobs)} · ${t("transporterApp.stats.intercity", "{{count}} city to city", { count: stats.total.intercity })}`}
                />
                <Tile
                    label={t("transporterApp.stats.accepted", "Prices accepted")}
                    value={stats.offers.acceptRate === null ? "—" : `${stats.offers.acceptRate} %`}
                    caption={t("transporterApp.stats.sent", "{{count}} prices sent", { count: stats.offers.sent })}
                />
                <Tile label={t("transporterApp.stats.averagePrice", "Average job")} value={stats.averagePrice === null ? "—" : money(t, stats.averagePrice, lang)} />
                <Tile
                    label={t("transporterApp.stats.rating", "Rating")}
                    value={stats.rating.count ? `★ ${stats.rating.average.toFixed(1)}` : "—"}
                    caption={t("transporterApp.reviews.count", "{{count}} ratings", { count: stats.rating.count })}
                />
                <Tile label={t("transporterApp.stats.cancelled", "Jobs I cancelled")} value={formatNumber(stats.cancelledByMe, lang)} />
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 1 }}>{t("transporterApp.stats.chart", "Earnings of the last 14 days")}</Typography>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "flex-end", height: 110 }} dir="ltr">
                {stats.days.map((day) => (
                    <Tooltip key={day.date} title={`${day.date} · ${money(t, day.earnings, lang)} · ${jobs(day.jobs)}`}>
                        <Box sx={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}>
                            <Box sx={{ width: "100%", height: `${Math.max(3, (day.earnings / max) * 100)}%`, borderRadius: "6px 6px 2px 2px", bgcolor: day.earnings ? "#06B6D4" : "neutral.200" }} />
                        </Box>
                    </Tooltip>
                ))}
            </Stack>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                {t("transporterApp.stats.note", "From the accepted prices of the jobs you delivered in the app. Paid directly by the client: the app does not take a commission.")}
            </Typography>
        </Paper>
    );
}
