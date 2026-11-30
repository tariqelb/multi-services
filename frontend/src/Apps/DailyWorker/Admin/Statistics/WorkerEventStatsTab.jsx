// src/Apps/DailyWorker/Admin/Statistics/WorkerEventStatsTab.jsx
//
// Daily worker › Statistics: one tab of counted events (pages opened,
// external profiles opened, call / WhatsApp buttons pressed). Same layout for
// the three: totals, over time, hours of the day, top items, by trade / city.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Stack } from "@mui/material";
import { InsightsOutlined, PeopleAltOutlined, PercentOutlined, Inventory2Outlined } from "@mui/icons-material";

import {
    BarChartView,
    ChartCard,
    ChartGrid,
    DonutChart,
    ErrorBanner,
    HourlyChart,
    KpiGrid,
    LoadingState,
    RangeSelect,
    RankedList,
    RefreshButton,
    SectionHeader,
    StatCard,
    TrendChart,
    useAnalyticsData,
} from "../../../../Components/Analytics/AnalyticsUI";
import { formatDecimal, formatNumber, formatPercent, getLocale } from "../../../../Components/Analytics/analyticsUtils";
import TypeChips from "../../../../Components/Analytics/TypeChips";
import useStatLabels from "./useStatLabels";

/**
 * breakdown: "itemTypes" | "sources" | "channels" — the donut chart.
 * typeOptions: [{ value, label, icon }] — chips to show one kind of page.
 */
export default function WorkerEventStatsTab({ url, icon, title, subtitle, color = "#2563EB", typeOptions, breakdown, rateLabel }) {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const labels = useStatLabels();
    const [range, setRange] = useState("30d");
    const [type, setType] = useState("all");
    const { data, loading, error, reload } = useAnalyticsData(url, typeOptions ? { range, type } : { range });

    if (loading && !data) return <LoadingState />;

    const summary = data?.summary || {};
    const breakdownName = (value) => (breakdown === "sources" ? value : labels.value(value));
    const breakdownRows = (data?.[breakdown] || []).map((row) => ({ name: breakdownName(row.name), value: row.count }));
    const total = t("workerStats.events.total", "Total");

    return (
        <Stack spacing={3}>
            <SectionHeader icon={icon} title={title} subtitle={subtitle}>
                <RangeSelect value={range} onChange={setRange} />
                <RefreshButton onClick={reload} loading={loading} />
            </SectionHeader>

            {typeOptions && <TypeChips value={type} onChange={setType} options={typeOptions} />}

            <ErrorBanner error={error} />

            <KpiGrid>
                <StatCard title={total} value={formatNumber(summary.total?.value, locale)} change={summary.total?.change} icon={<InsightsOutlined />} color={color} locale={locale} />
                <StatCard
                    title={t("workerStats.events.unique", "Unique visitors")}
                    value={formatNumber(summary.uniqueVisitors?.value, locale)}
                    change={summary.uniqueVisitors?.change}
                    description={t("workerStats.events.perVisitor", "{{value}} per visitor", { value: formatDecimal(summary.perVisitor, locale) })}
                    icon={<PeopleAltOutlined />}
                    color="#9333EA"
                    locale={locale}
                />
                <StatCard title={t("workerStats.events.items", "Pages concerned")} value={formatNumber(summary.items, locale)} icon={<Inventory2Outlined />} color="#0891B2" locale={locale} />
                {rateLabel && <StatCard title={rateLabel} value={formatPercent(data?.contactRate, locale)} icon={<PercentOutlined />} color="#16A34A" locale={locale} />}
            </KpiGrid>

            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("workerStats.events.trend", "Over time")} height={300}>
                    <TrendChart
                        data={data?.trend || []}
                        locale={locale}
                        series={[
                            { key: "count", name: total, color },
                            { key: "unique", name: t("workerStats.events.unique", "Unique visitors"), color: "#9333EA" },
                        ]}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.events.hours", "Hours of the day")} height={300}>
                    <HourlyChart data={data?.hourly || []} name={total} color={color} locale={locale} />
                </ChartCard>
            </ChartGrid>

            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("workerStats.events.topItems", "Top pages")} height={null}>
                    <RankedList
                        color={color}
                        emptyMessage={t("workerStats.empty", "Nothing in this period.")}
                        items={(data?.topItems || []).map((row) => ({
                            key: row.id || row.title,
                            primary: row.title || "—",
                            secondary: [labels.value(row.itemType), row.trade ? labels.trade(row.trade) : "", row.city ? labels.city(row.city) : "", row.sourceDomain]
                                .filter(Boolean)
                                .join(" · "),
                            value: row.count,
                            onClick: row.link ? () => window.open(row.link, "_blank", "noopener") : undefined,
                        }))}
                    />
                </ChartCard>
                <ChartCard title={t(`workerStats.breakdown.${breakdown}`, breakdown)} height={300}>
                    <DonutChart data={breakdownRows} locale={locale} />
                </ChartCard>
            </ChartGrid>

            <ChartGrid>
                <ChartCard title={t("workerStats.events.trades", "By trade")} height={300}>
                    <BarChartView
                        data={(data?.trades || []).map((row) => ({ ...row, name: labels.trade(row.name) }))}
                        bars={[{ key: "count", name: total, color }]}
                        layout="vertical"
                        labelWidth={140}
                        locale={locale}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.events.cities", "By city")} height={300}>
                    <BarChartView
                        data={(data?.cities || []).map((row) => ({ ...row, name: labels.city(row.name) }))}
                        bars={[{ key: "count", name: total, color: "#0891B2" }]}
                        layout="vertical"
                        locale={locale}
                    />
                </ChartCard>
            </ChartGrid>
        </Stack>
    );
}
