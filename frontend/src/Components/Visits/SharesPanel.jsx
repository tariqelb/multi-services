// src/Components/Visits/SharesPanel.jsx
//
// Admin > Visits: sharing statistics. How often items are shared (Share
// button: WhatsApp, Facebook, Telegram, copied link, phone share sheet) and
// how many people opened a shared link (visits brought by sharing).
// API: GET /api/dashboard/shares?range=30d

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Stack } from "@mui/material";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import AdsClickRoundedIcon from "@mui/icons-material/AdsClickRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";

import { BarChartView, ChartCard, ChartGrid, DonutChart, ErrorBanner, KpiGrid, RankedList, SectionHeader, StatCard, TrendChart, useAnalyticsData } from "../Analytics/AnalyticsUI";
import { formatDecimal, formatNumber, getLocale } from "../Analytics/analyticsUtils";

const CHANNEL_COLORS = { whatsapp: "#25D366", facebook: "#1877F2", telegram: "#229ED9", copy: "#64748B", native: "#7C3AED" };

export default function SharesPanel({ range }) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const locale = getLocale(i18n.language);
    const lang = String(i18n.resolvedLanguage || i18n.language || "fr").slice(0, 2);
    const { data, error } = useAnalyticsData("/dashboard/shares", { range, lang });

    const kpis = data?.kpis || {};
    const typeLabel = (type) => t(`share.types.${type}`, type);
    const channelLabel = (channel) => t(`share.channels.${channel}`, channel);

    return (
        <Stack spacing={3}>
            <SectionHeader
                icon={<IosShareRoundedIcon />}
                title={t("share.stats.title", "Sharing")}
                subtitle={t("share.stats.subtitle", "Items shared with the Share button, and people who opened a shared link.")}
            />
            <ErrorBanner error={error} />
            <KpiGrid>
                <StatCard title={t("share.stats.shares", "Shares")} value={formatNumber(kpis.shares?.value, locale)} change={kpis.shares?.change} icon={<IosShareRoundedIcon />} locale={locale} />
                <StatCard title={t("share.stats.opens", "Visits from shared links")} value={formatNumber(kpis.opens?.value, locale)} change={kpis.opens?.change} icon={<AdsClickRoundedIcon />} locale={locale} />
                <StatCard title={t("share.stats.sharers", "People who shared")} value={formatNumber(kpis.sharers, locale)} icon={<GroupsRoundedIcon />} locale={locale} />
                <StatCard
                    title={t("share.stats.opensPerShare", "Visits per share")}
                    value={formatDecimal(kpis.opensPerShare, locale)}
                    description={t("share.stats.opensPerShareHint", "How many people open what is shared")}
                    icon={<TrendingUpRoundedIcon />}
                    locale={locale}
                />
            </KpiGrid>
            <ChartCard title={t("share.stats.trend", "Shares and visits from shared links")} height={300}>
                <TrendChart
                    data={data?.trend || []}
                    locale={locale}
                    series={[
                        { key: "shares", name: t("share.stats.shares", "Shares"), color: "#7C3AED" },
                        { key: "opens", name: t("share.stats.opens", "Visits from shared links"), color: "#16A34A" },
                    ]}
                />
            </ChartCard>
            <ChartGrid template="1fr 1fr">
                <ChartCard title={t("share.stats.channels", "Shared with")} height={300}>
                    <DonutChart data={(data?.channels || []).map((row) => ({ name: channelLabel(row.name), value: row.value, color: CHANNEL_COLORS[row.name] }))} locale={locale} />
                </ChartCard>
                <ChartCard title={t("share.stats.types", "What is shared")} height={300}>
                    <BarChartView
                        data={(data?.types || []).map((row) => ({ name: typeLabel(row.name), shares: row.shares, opens: row.opens }))}
                        locale={locale}
                        layout="vertical"
                        labelWidth={130}
                        bars={[
                            { key: "shares", name: t("share.stats.shares", "Shares"), color: "#7C3AED" },
                            { key: "opens", name: t("share.stats.opens", "Visits from shared links"), color: "#16A34A" },
                        ]}
                    />
                </ChartCard>
            </ChartGrid>
            <ChartCard title={t("share.stats.top", "Most shared")} height={null}>
                <RankedList
                    items={(data?.top || []).map((row) => ({
                        key: `${row.type}-${row.itemId}`,
                        primary: row.title || t("share.unavailable", "No longer visible"),
                        secondary: `${typeLabel(row.type)} · ${t("share.stats.sharesCount", "{{count}} shares", { count: row.shares })} · ${t("share.stats.opensCount", "{{count}} visits", { count: row.opens })}`,
                        value: row.shares + row.opens,
                        onClick: row.path ? () => navigate(row.path) : undefined,
                    }))}
                    color="#7C3AED"
                />
            </ChartCard>
        </Stack>
    );
}
