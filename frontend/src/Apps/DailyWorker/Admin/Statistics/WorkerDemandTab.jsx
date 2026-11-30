// src/Apps/DailyWorker/Admin/Statistics/WorkerDemandTab.jsx
//
// Daily worker › Statistics › Trade demand: what clients look for (searches
// with a trade / a city, job requests) compared with the workers offering
// it. Shows where workers are missing ("searches without any worker",
// trades and cities with 2+ demands per worker), and how fast job requests
// get an answer.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import {
    AssignmentOutlined,
    EngineeringOutlined,
    ManageSearchOutlined,
    NotificationsActiveOutlined,
    SearchOffOutlined,
    TimerOutlined,
    TrendingUpOutlined,
    WarningAmberOutlined,
} from "@mui/icons-material";

import {
    BarChartView,
    ChartCard,
    ChartGrid,
    DonutChart,
    EmptyState,
    ErrorBanner,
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
import useStatLabels from "./useStatLabels";

function DemandTable({ rows, nameOf, nameLabel, locale }) {
    const { t } = useTranslation();
    if (!rows?.length) return <EmptyState message={t("workerStats.empty", "Nothing in this period.")} />;
    return (
        <TableContainer sx={{ maxHeight: 420 }}>
            <Table size="small" stickyHeader>
                <TableHead>
                    <TableRow>
                        <TableCell>{nameLabel}</TableCell>
                        <TableCell align="right">{t("workerStats.demand.searches", "Searches")}</TableCell>
                        <TableCell align="right">{t("workerStats.demand.unmet", "Without result")}</TableCell>
                        <TableCell align="right">{t("workerStats.demand.jobs", "Job requests")}</TableCell>
                        <TableCell align="right">{t("workerStats.demand.workers", "Workers")}</TableCell>
                        <TableCell align="right">{t("workerStats.demand.perWorker", "Demand per worker")}</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {rows.map((row) => {
                        const missing = row.workers === 0;
                        const tight = !missing && row.underserved;
                        return (
                            <TableRow key={row.name} hover>
                                <TableCell sx={{ fontWeight: 600 }}>{nameOf(row.name)}</TableCell>
                                <TableCell align="right">{formatNumber(row.searches, locale)}</TableCell>
                                <TableCell align="right" sx={{ color: row.unmet ? "error.main" : "text.secondary", whiteSpace: "nowrap" }}>
                                    {formatNumber(row.unmet, locale)}
                                    {row.unmet ? ` (${formatPercent(row.unmetRate, locale)})` : ""}
                                </TableCell>
                                <TableCell align="right">{formatNumber(row.jobs, locale)}</TableCell>
                                <TableCell align="right">{formatNumber(row.workers, locale)}</TableCell>
                                <TableCell align="right">
                                    {missing ? (
                                        <Chip size="small" color="error" label={t("workerStats.demand.noWorker", "No worker")} />
                                    ) : (
                                        <Chip size="small" color={tight ? "warning" : "default"} variant={tight ? "filled" : "outlined"} label={formatDecimal(row.demandPerWorker, locale)} />
                                    )}
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );
}

export default function WorkerDemandTab() {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const labels = useStatLabels();
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData("/workers/admin/statistics/demand", { range });

    if (loading && !data) return <LoadingState />;

    const summary = data?.summary || {};
    const hours = (value) => t("workerStats.demand.hours", "{{value}} h", { value: formatDecimal(value, locale) });

    return (
        <Stack spacing={3}>
            <SectionHeader
                icon={<TrendingUpOutlined />}
                title={t("workerStats.demand.title", "Trade demand")}
                subtitle={t("workerStats.demand.subtitle", "What clients look for (searches and job requests) compared with the workers offering it.")}
            >
                <RangeSelect value={range} onChange={setRange} />
                <RefreshButton onClick={reload} loading={loading} />
            </SectionHeader>

            <ErrorBanner error={error} />

            <KpiGrid>
                <StatCard
                    title={t("workerStats.demand.searchesKpi", "Searches by trade or city")}
                    value={formatNumber(summary.searches?.value, locale)}
                    change={summary.searches?.change}
                    description={t("workerStats.demand.searchers", "{{count}} visitors", { count: formatNumber(summary.searchers, locale) })}
                    icon={<ManageSearchOutlined />}
                    color="#9333EA"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.unmetKpi", "Searches without any worker")}
                    value={formatNumber(summary.unmet?.value, locale)}
                    change={summary.unmet?.change}
                    inverse
                    description={formatPercent(summary.unmetRate, locale)}
                    icon={<SearchOffOutlined />}
                    color="#DC2626"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.jobsKpi", "Job requests")}
                    value={formatNumber(summary.jobs?.value, locale)}
                    change={summary.jobs?.change}
                    description={t("workerStats.demand.openJobs", "{{count}} open now", { count: formatNumber(summary.openJobs, locale) })}
                    icon={<AssignmentOutlined />}
                    color="#0891B2"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.firstResponse", "First worker interested after")}
                    value={hours(summary.averageFirstResponseHours)}
                    description={t("workerStats.demand.median", "Median: {{value}}", { value: hours(summary.medianFirstResponseHours) })}
                    icon={<TimerOutlined />}
                    color="#F59E0B"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.workersKpi", "Workers online")}
                    value={formatNumber(summary.workers, locale)}
                    description={t("workerStats.demand.availableNow", "{{count}} available now", { count: formatNumber(summary.availableNow, locale) })}
                    icon={<EngineeringOutlined />}
                    color="#0D9488"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.alertWorkers", "Workers receiving job requests")}
                    value={formatNumber(summary.alertWorkers, locale)}
                    icon={<NotificationsActiveOutlined />}
                    color="#2563EB"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.underservedTrades", "Trades lacking workers")}
                    value={formatNumber(summary.underservedTrades, locale)}
                    description={t("workerStats.demand.underservedHint", "No worker, or 1 search in 5 finds nobody")}
                    icon={<WarningAmberOutlined />}
                    color="#EA580C"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.demand.underservedCities", "Cities lacking workers")}
                    value={formatNumber(summary.underservedCities, locale)}
                    description={t("workerStats.demand.underservedHint", "No worker, or 1 search in 5 finds nobody")}
                    icon={<WarningAmberOutlined />}
                    color="#EA580C"
                    locale={locale}
                />
            </KpiGrid>

            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("workerStats.demand.trend", "Searches and job requests")} height={300}>
                    <TrendChart
                        data={data?.trend || []}
                        locale={locale}
                        series={[
                            { key: "searches", name: t("workerStats.demand.searches", "Searches"), color: "#9333EA" },
                            { key: "unmet", name: t("workerStats.demand.unmet", "Without result"), color: "#DC2626" },
                            { key: "jobs", name: t("workerStats.demand.jobs", "Job requests"), color: "#0891B2" },
                        ]}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.demand.unmetCombos", "Searched without any worker")} height={null}>
                    <RankedList
                        color="#DC2626"
                        emptyMessage={t("workerStats.demand.noUnmet", "Every search found at least one worker.")}
                        items={(data?.unmetCombos || []).map((row, index) => ({
                            key: `${row.trade}-${row.city}-${index}`,
                            primary: row.trade ? labels.trade(row.trade) : t("workerStats.demand.anyTrade", "Any trade"),
                            secondary: row.city ? labels.city(row.city) : t("workerStats.demand.anyCity", "Any city"),
                            value: row.count,
                        }))}
                    />
                </ChartCard>
            </ChartGrid>

            <ChartCard
                title={t("workerStats.demand.byTrade", "Demand and workers by trade")}
                subtitle={t("workerStats.demand.tableHint", "Orange: 1 search in 5 or more finds nobody. Red: nobody offers it.")}
                height={null}
            >
                <DemandTable rows={data?.trades} nameOf={labels.trade} nameLabel={t("workerStats.demand.trade", "Trade")} locale={locale} />
            </ChartCard>

            <ChartCard title={t("workerStats.demand.byCity", "Demand and workers by city")} height={null}>
                <DemandTable rows={data?.cities} nameOf={labels.city} nameLabel={t("workerStats.demand.city", "City")} locale={locale} />
            </ChartCard>

            <ChartGrid template="5fr 7fr">
                <ChartCard title={t("workerStats.demand.outcomes", "What became of the job requests")} height={320}>
                    <DonutChart data={(data?.jobOutcomes || []).map((row) => ({ name: labels.value(row.name), value: row.count }))} locale={locale} />
                </ChartCard>
                <ChartCard title={t("workerStats.demand.searchesByTrade", "Most searched trades")} height={320}>
                <BarChartView
                    data={(data?.trades || []).slice(0, 10).map((row) => ({ name: labels.trade(row.name), searches: row.searches, jobs: row.jobs, workers: row.workers }))}
                    bars={[
                        { key: "searches", name: t("workerStats.demand.searches", "Searches"), color: "#9333EA" },
                        { key: "jobs", name: t("workerStats.demand.jobs", "Job requests"), color: "#0891B2" },
                        { key: "workers", name: t("workerStats.demand.workers", "Workers"), color: "#0D9488" },
                    ]}
                    locale={locale}
                />
                </ChartCard>
            </ChartGrid>

            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {t("workerStats.demand.note", "A search counts when a visitor filters the workers by trade or city (once per 10 minutes). Workers offering all of Morocco are not counted per city.")}
            </Typography>
        </Stack>
    );
}
