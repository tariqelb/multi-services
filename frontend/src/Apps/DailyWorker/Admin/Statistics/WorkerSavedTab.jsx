// src/Apps/DailyWorker/Admin/Statistics/WorkerSavedTab.jsx
//
// Daily worker › Statistics › Saved profiles: profiles users saved for later
// (the bookmark on cards and profile pages) — how many, by how many users,
// over time, the most saved workers, by trade and by city.
// API: GET /api/workers/admin/statistics/saved

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Stack } from "@mui/material";
import { BookmarksOutlined, BookmarkAddedOutlined, EngineeringOutlined, PeopleAltOutlined, Inventory2Outlined } from "@mui/icons-material";

import {
    BarChartView,
    ChartCard,
    ChartGrid,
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
import { formatDecimal, formatNumber, getLocale } from "../../../../Components/Analytics/analyticsUtils";
import useStatLabels from "./useStatLabels";

const COLOR = "#0D9488";

export default function WorkerSavedTab() {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const labels = useStatLabels();
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData("/workers/admin/statistics/saved", { range });

    if (loading && !data) return <LoadingState />;

    const saves = data?.kpis?.saves || {};
    const summary = data?.summary || {};
    const savesLabel = t("workerStats.saved.saves", "Profiles saved");

    return (
        <Stack spacing={3}>
            <SectionHeader
                icon={<BookmarksOutlined />}
                title={t("workerStats.saved.title", "Saved profiles")}
                subtitle={t("workerStats.saved.subtitle", "Worker profiles that users saved for later with the bookmark: the workers clients want to call again.")}
            >
                <RangeSelect value={range} onChange={setRange} />
                <RefreshButton onClick={reload} loading={loading} />
            </SectionHeader>

            <ErrorBanner error={error} />

            <KpiGrid>
                <StatCard title={savesLabel} value={formatNumber(saves.value, locale)} change={saves.change} icon={<BookmarkAddedOutlined />} color={COLOR} locale={locale} />
                <StatCard
                    title={t("workerStats.saved.savers", "Users who saved")}
                    value={formatNumber(summary.savers, locale)}
                    description={t("workerStats.saved.perSaver", "{{value}} profiles per user", { value: formatDecimal(summary.savesPerSaver, locale) })}
                    icon={<PeopleAltOutlined />}
                    color="#9333EA"
                    locale={locale}
                />
                <StatCard title={t("workerStats.saved.profilesSaved", "Different workers saved")} value={formatNumber(summary.profilesSaved, locale)} icon={<EngineeringOutlined />} color="#0891B2" locale={locale} />
                <StatCard
                    title={t("workerStats.saved.totalNow", "Saved in total")}
                    value={formatNumber(summary.totalNow, locale)}
                    description={t("workerStats.saved.totalNowHint", "All saved profiles today, every period")}
                    icon={<Inventory2Outlined />}
                    color="#F59E0B"
                    locale={locale}
                />
            </KpiGrid>

            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("workerStats.events.trend", "Over time")} height={300}>
                    <TrendChart data={data?.trend || []} locale={locale} series={[{ key: "saves", name: savesLabel, color: COLOR }]} />
                </ChartCard>
                <ChartCard title={t("workerStats.saved.mostSaved", "Most saved workers")} height={null}>
                    <RankedList
                        color={COLOR}
                        emptyMessage={t("workerStats.empty", "Nothing in this period.")}
                        items={(data?.mostSaved || []).map((row) => ({
                            key: row.id,
                            primary: row.name || "—",
                            secondary: [
                                row.trade === "other" && row.customTrade ? row.customTrade : row.trade ? labels.trade(row.trade) : "",
                                row.city ? labels.city(row.city) : "",
                                t("workerStats.saved.byUsers", "{{count}} users", { count: row.savers || 0 }),
                                row.active ? "" : t("workerStats.saved.inactive", "Not online"),
                            ]
                                .filter(Boolean)
                                .join(" · "),
                            value: row.saves,
                            onClick: row.link ? () => window.open(row.link, "_blank", "noopener") : undefined,
                        }))}
                    />
                </ChartCard>
            </ChartGrid>

            <ChartGrid>
                <ChartCard title={t("workerStats.events.trades", "By trade")} height={300}>
                    <BarChartView
                        data={(data?.byTrade || []).map((row) => ({ ...row, name: labels.trade(row.name) }))}
                        bars={[{ key: "value", name: savesLabel, color: COLOR }]}
                        layout="vertical"
                        labelWidth={140}
                        locale={locale}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.events.cities", "By city")} height={300}>
                    <BarChartView
                        data={(data?.byCity || []).map((row) => ({ ...row, name: labels.city(row.name) }))}
                        bars={[{ key: "value", name: savesLabel, color: "#0891B2" }]}
                        layout="vertical"
                        locale={locale}
                    />
                </ChartCard>
            </ChartGrid>
        </Stack>
    );
}
