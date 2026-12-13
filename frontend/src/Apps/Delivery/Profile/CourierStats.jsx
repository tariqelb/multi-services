// src/Apps/Delivery/Profile/CourierStats.jsx
// A delivery man's own figures: earnings and deliveries (today, 7 days, 30
// days, total), prices accepted, average delivery, rating, the last 14 days,
// and when the clients of his city ask (busy hours, what they send) to choose
// his hours.  API: GET /api/courier/me/stats

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Paper, Skeleton, Stack, Tooltip, Typography } from "@mui/material";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";

import axiosInstance from "../../../api/axiosInstance";
import { formatNumber, langOf, money, serviceLabel } from "../courierFormat";

function Tile({ label, value, caption }) {
    return (
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: "14px", minWidth: 0 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>{label}</Typography>
            <Typography sx={{ fontWeight: 900, fontSize: "1.3rem", lineHeight: 1.3, overflowWrap: "anywhere" }}>{value}</Typography>
            {caption && <Typography variant="caption" sx={{ color: "text.secondary" }}>{caption}</Typography>}
        </Paper>
    );
}

export default function CourierStats() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [stats, setStats] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/courier/me/stats")
            .then(({ data }) => !cancelled && setStats(data.stats))
            .catch(() => !cancelled && setFailed(true));
        return () => {
            cancelled = true;
        };
    }, []);

    if (failed) return null;
    if (!stats) return <Skeleton variant="rounded" height={220} sx={{ borderRadius: 4 }} />;

    const jobs = (count) => t("deliveryApp.rating.jobs", "{{count}} jobs", { count });
    const max = Math.max(1, ...stats.days.map((day) => day.earnings));

    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 2 }}>
                <InsightsRoundedIcon color="primary" />
                <Typography sx={{ fontWeight: 800 }}>{t("deliveryApp.stats.title", "My activity")}</Typography>
            </Stack>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.25 }}>
                <Tile label={t("deliveryApp.stats.today", "Today")} value={money(t, stats.today.earnings, lang)} caption={jobs(stats.today.jobs)} />
                <Tile label={t("deliveryApp.stats.week", "Last 7 days")} value={money(t, stats.week.earnings, lang)} caption={jobs(stats.week.jobs)} />
                <Tile label={t("deliveryApp.stats.month", "Last 30 days")} value={money(t, stats.month.earnings, lang)} caption={jobs(stats.month.jobs)} />
                <Tile
                    label={t("deliveryApp.stats.total", "Since the start")}
                    value={money(t, stats.total.earnings, lang)}
                    caption={`${jobs(stats.total.jobs)} · ${t("deliveryApp.stats.intercity", "{{count}} to nearby towns", { count: stats.total.intercity })}`}
                />
                <Tile
                    label={t("deliveryApp.stats.accepted", "Prices accepted")}
                    value={stats.offers.acceptRate === null ? "—" : `${stats.offers.acceptRate} %`}
                    caption={t("deliveryApp.stats.sent", "{{count}} prices sent", { count: stats.offers.sent })}
                />
                <Tile label={t("deliveryApp.stats.averagePrice", "Average job")} value={stats.averagePrice === null ? "—" : money(t, stats.averagePrice, lang)} />
                <Tile
                    label={t("deliveryApp.stats.rating", "Rating")}
                    value={stats.rating.count ? `★ ${stats.rating.average.toFixed(1)}` : "—"}
                    caption={t("deliveryApp.reviews.count", "{{count}} ratings", { count: stats.rating.count })}
                />
                <Tile label={t("deliveryApp.stats.cancelled", "Jobs I cancelled")} value={formatNumber(stats.cancelledByMe, lang)} />
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 1 }}>{t("deliveryApp.stats.chart", "Earnings of the last 14 days")}</Typography>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: "flex-end", height: 110 }} dir="ltr">
                {stats.days.map((day) => (
                    <Tooltip key={day.date} title={`${day.date} · ${money(t, day.earnings, lang)} · ${jobs(day.jobs)}`}>
                        <Box sx={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}>
                            <Box sx={{ width: "100%", height: `${Math.max(3, (day.earnings / max) * 100)}%`, borderRadius: "6px 6px 2px 2px", bgcolor: day.earnings ? "#EC4899" : "neutral.200" }} />
                        </Box>
                    </Tooltip>
                ))}
            </Stack>
            {stats.cityDemand?.hours?.some((hour) => hour.count) && (
                <>
                    <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 0.5 }}>{t("deliveryApp.stats.busyHours", "When clients of your city ask (last 30 days)")}</Typography>
                    <Stack direction="row" spacing={0.25} sx={{ alignItems: "flex-end", height: 80 }} dir="ltr">
                        {stats.cityDemand.hours.map((hour) => {
                            const top = Math.max(1, ...stats.cityDemand.hours.map((item) => item.count));
                            return (
                                <Tooltip key={hour.hour} title={t("deliveryApp.stats.hourTip", "{{hour}}h: {{count}} requests", { hour: hour.hour, count: hour.count })}>
                                    <Box sx={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}>
                                        <Box sx={{ width: "100%", height: `${Math.max(3, (hour.count / top) * 100)}%`, borderRadius: "4px 4px 1px 1px", bgcolor: hour.count === top ? "#BE185D" : "#F9A8D4" }} />
                                    </Box>
                                </Tooltip>
                            );
                        })}
                    </Stack>
                    <Stack direction="row" sx={{ justifyContent: "space-between", color: "text.secondary" }} dir="ltr">
                        {[0, 6, 12, 18, 23].map((hour) => <Typography key={hour} variant="caption">{hour}h</Typography>)}
                    </Stack>
                    {stats.cityDemand.categories?.length > 0 && (
                        <Typography variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
                            {t("deliveryApp.stats.topCategories", "Most asked: {{list}}", { list: stats.cityDemand.categories.slice(0, 3).map((row) => serviceLabel(t, row.name)).join(", ") })}
                        </Typography>
                    )}
                </>
            )}
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                {t("deliveryApp.stats.note", "From the accepted prices of the jobs you delivered in the app. Paid directly by the client: the app does not take a commission.")}
            </Typography>
        </Paper>
    );
}
