// src/Apps/DailyWorker/Admin/Statistics/WorkerOverviewTab.jsx
//
// Daily worker › Statistics › Overview: visitors, profile views, calls,
// searches, new workers, job requests and material in one place, the
// visitor journey and what is online right now.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Stack, Typography } from "@mui/material";
import {
    AssignmentOutlined,
    BookmarkAddedOutlined,
    DashboardOutlined,
    EngineeringOutlined,
    ForumOutlined,
    HandymanOutlined,
    ManageSearchOutlined,
    MouseOutlined,
    OpenInNewOutlined,
    PeopleAltOutlined,
    PhoneInTalkOutlined,
    StarBorderOutlined,
} from "@mui/icons-material";

import {
    ChartCard,
    ChartGrid,
    DonutChart,
    ErrorBanner,
    KpiGrid,
    LoadingState,
    RangeSelect,
    RateBar,
    RefreshButton,
    SectionHeader,
    StatCard,
    TrendChart,
    useAnalyticsData,
} from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber, getLocale } from "../../../../Components/Analytics/analyticsUtils";
import useStatLabels from "./useStatLabels";

const KPIS = [
    { key: "uniqueVisitors", label: "Unique visitors", icon: <PeopleAltOutlined />, color: "#2563EB" },
    { key: "views", label: "Pages viewed", icon: <MouseOutlined />, color: "#0891B2" },
    { key: "contacts", label: "Calls & WhatsApp", icon: <PhoneInTalkOutlined />, color: "#16A34A" },
    { key: "searches", label: "Searches", icon: <ManageSearchOutlined />, color: "#9333EA" },
    { key: "externalClicks", label: "Other websites opened", icon: <OpenInNewOutlined />, color: "#EA580C" },
    { key: "saves", label: "Profiles saved", icon: <BookmarkAddedOutlined />, color: "#0D9488" },
    { key: "newWorkers", label: "New worker profiles", icon: <EngineeringOutlined />, color: "#0D9488" },
    { key: "newJobs", label: "Job requests", icon: <AssignmentOutlined />, color: "#0891B2" },
    { key: "newResponses", label: "Workers interested", icon: <ForumOutlined />, color: "#16A34A" },
    { key: "newPublications", label: "Material & wanted ads", icon: <HandymanOutlined />, color: "#F97316" },
    { key: "newReviews", label: "Reviews", icon: <StarBorderOutlined />, color: "#F59E0B" },
];

const FUNNEL_COLORS = ["#2563EB", "#0891B2", "#16A34A"];

export default function WorkerOverviewTab() {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const labels = useStatLabels();
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData("/workers/admin/statistics/overview", { range });

    if (loading && !data) return <LoadingState />;

    const kpis = data?.kpis || {};
    const ratios = data?.ratios || {};
    const stock = data?.stock || {};
    const top = data?.funnel?.[0]?.value || 0;

    return (
        <Stack spacing={3}>
            <SectionHeader
                icon={<DashboardOutlined />}
                title={t("workerStats.overview.title", "Daily worker overview")}
                subtitle={t("workerStats.overview.subtitle", "Workers, job requests, material market and other websites.")}
            >
                <RangeSelect value={range} onChange={setRange} />
                <RefreshButton onClick={reload} loading={loading} />
            </SectionHeader>

            <ErrorBanner error={error} />

            <KpiGrid columns={4}>
                {KPIS.map((item) => (
                    <StatCard
                        key={item.key}
                        title={t(`workerStats.kpis.${item.key}`, item.label)}
                        value={formatNumber(kpis[item.key]?.value, locale)}
                        change={kpis[item.key]?.change}
                        icon={item.icon}
                        color={item.color}
                        locale={locale}
                    />
                ))}
            </KpiGrid>

            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("workerStats.overview.trend", "Views, calls, searches and other websites")} height={320}>
                    <TrendChart
                        data={data?.trend || []}
                        locale={locale}
                        series={[
                            { key: "views", name: t("workerStats.kpis.views", "Pages viewed"), color: "#0891B2" },
                            { key: "contacts", name: t("workerStats.kpis.contacts", "Calls & WhatsApp"), color: "#16A34A" },
                            { key: "searches", name: t("workerStats.kpis.searches", "Searches"), color: "#9333EA" },
                            { key: "externalClicks", name: t("workerStats.kpis.externalClicks", "Other websites opened"), color: "#EA580C" },
                        ]}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.overview.funnel", "Visitor journey")} height={null}>
                    <Stack spacing={1.5}>
                        {(data?.funnel || []).map((step, index) => (
                            <Box key={step.key}>
                                <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                                    {t(`workerStats.funnel.${step.key}`, step.key)}
                                </Typography>
                                <Box sx={{ height: 34, borderRadius: 2, bgcolor: "action.hover", overflow: "hidden" }}>
                                    <Box
                                        sx={{
                                            width: `${top ? Math.max(6, (step.value / top) * 100) : 6}%`,
                                            height: "100%",
                                            bgcolor: FUNNEL_COLORS[index],
                                            color: "#fff",
                                            fontWeight: 800,
                                            display: "flex",
                                            alignItems: "center",
                                            px: 1.5,
                                        }}
                                    >
                                        {formatNumber(step.value, locale)}
                                    </Box>
                                </Box>
                            </Box>
                        ))}
                        <RateBar label={t("workerStats.overview.contactRate", "Views that led to a call")} value={ratios.contactRate} color="#16A34A" locale={locale} />
                        <RateBar label={t("workerStats.overview.unmetRate", "Searches without any worker")} value={ratios.unmetSearchRate} color="#DC2626" locale={locale} />
                        <RateBar
                            label={t("workerStats.overview.availableRate", "Workers available now")}
                            caption={t("workerStats.overview.availableCaption", "{{available}} of {{total}}", {
                                available: formatNumber(stock.availableNow, locale),
                                total: formatNumber(stock.workers, locale),
                            })}
                            value={ratios.availableNowRate}
                            color="#0D9488"
                            locale={locale}
                        />
                    </Stack>
                </ChartCard>
            </ChartGrid>

            <ChartGrid template="1fr 1fr 1fr">
                <ChartCard title={t("workerStats.overview.online", "Online now")} height={300}>
                    <DonutChart data={(data?.inventory || []).map((row) => ({ ...row, name: labels.value(row.name) }))} locale={locale} />
                </ChartCard>
                <ChartCard title={t("workerStats.overview.new", "Published in this period")} height={300}>
                    <DonutChart data={(data?.newByType || []).map((row) => ({ ...row, name: labels.value(row.name) }))} locale={locale} />
                </ChartCard>
                <ChartCard title={t("workerStats.overview.channels", "Calls by channel")} height={300}>
                    <DonutChart data={(data?.contactChannels || []).map((row) => ({ name: labels.value(row.name), value: row.count }))} locale={locale} />
                </ChartCard>
            </ChartGrid>

            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {t("workerStats.overview.note", "Views, searches, calls and other websites are counted from this version on. Owners and bots are not counted.")}
            </Typography>
        </Stack>
    );
}
