// src/Apps/Companies/Admin/CompanyStatisticsPage.jsx
// Admin › Services & Companies › Statistics (/admin/services-companies/statistics):
// company pages (new, visible, verified, on the map), how much clients look at
// them (views, contact clicks, saves), categories, cities, kinds, verification,
// the most viewed and the most contacted.
// API: GET /api/company/admin/statistics/overview?range=

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Stack } from "@mui/material";
import { BookmarkAddedOutlined, InsightsOutlined, MapOutlined, PersonAddAltOutlined, TouchAppOutlined, VerifiedOutlined, VisibilityOutlined } from "@mui/icons-material";

import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import { BarChartView, ChartCard, ChartGrid, DonutChart, ErrorBanner, KpiGrid, LoadingState, RangeSelect, RankedList, RefreshButton, StatCard, TrendChart, useAnalyticsData } from "../../../Components/Analytics/AnalyticsUI";
import { formatNumber, getLocale } from "../../../Components/Analytics/analyticsUtils";
import { categoryLabel, kindLabel } from "../companyFormat";

const VERIFICATION = { none: "Not asked", pending: "Waiting", verified: "Verified", rejected: "Refused" };
const openCompany = (id) => () => window.open(`/services-companies/${id}`, "_blank");

export default function CompanyStatisticsPage() {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData("/company/admin/statistics/overview", { range });
    const kpis = data?.kpis || {};
    const stock = data?.stock || {};

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<InsightsOutlined />}
                title={t("companyStats.title", "Services & Companies statistics")}
                subtitle={t("companyStats.subtitle", "Company pages, where they are, what they do, and how much clients look at them and contact them.")}
                action={
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <RangeSelect value={range} onChange={setRange} />
                        <RefreshButton onClick={reload} loading={loading} />
                    </Stack>
                }
            />
            {loading && !data ? (
                <LoadingState />
            ) : (
                <Stack spacing={3}>
                    <ErrorBanner error={error} />
                    <KpiGrid columns={4}>
                        <StatCard title={t("companyStats.kpis.newCompanies", "New company pages")} value={formatNumber(kpis.newCompanies?.value, locale)} change={kpis.newCompanies?.change} icon={<PersonAddAltOutlined />} color="#7C3AED" locale={locale} />
                        <StatCard
                            title={t("companyStats.kpis.companies", "Visible company pages")}
                            value={formatNumber(stock.companies, locale)}
                            description={t("companyStats.kpis.hiddenBlocked", "{{hidden}} hidden · {{blocked}} blocked", { hidden: stock.hidden || 0, blocked: stock.blocked || 0 })}
                            icon={<VisibilityOutlined />}
                            color="#2563EB"
                            locale={locale}
                        />
                        <StatCard
                            title={t("companyStats.kpis.verified", "Verified")}
                            value={formatNumber(stock.verified, locale)}
                            description={t("companyStats.kpis.pending", "{{count}} waiting for a check", { count: stock.pendingVerification || 0 })}
                            icon={<VerifiedOutlined />}
                            color="#0891B2"
                            locale={locale}
                        />
                        <StatCard title={t("companyStats.kpis.onMap", "On the map")} value={formatNumber(stock.onMap, locale)} icon={<MapOutlined />} color="#16A34A" locale={locale} />
                        <StatCard title={t("companyStats.kpis.views", "Page views (all time)")} value={formatNumber(stock.views, locale)} icon={<VisibilityOutlined />} color="#6366F1" locale={locale} />
                        <StatCard title={t("companyStats.kpis.contacts", "Contact clicks (all time)")} value={formatNumber(stock.contactClicks, locale)} icon={<TouchAppOutlined />} color="#16A34A" locale={locale} />
                        <StatCard title={t("companyStats.kpis.saves", "Companies saved")} value={formatNumber(kpis.saves?.value, locale)} change={kpis.saves?.change} icon={<BookmarkAddedOutlined />} color="#CA8A04" locale={locale} />
                    </KpiGrid>
                    <ChartGrid template="7fr 5fr">
                        <ChartCard title={t("companyStats.trend", "New company pages")} height={300}>
                            <TrendChart data={data?.trend || []} locale={locale} series={[{ key: "companies", name: t("companyStats.kpis.newCompanies", "New company pages"), color: "#7C3AED" }]} />
                        </ChartCard>
                        <ChartCard title={t("companyStats.verification", "Verification")} height={300}>
                            <DonutChart data={(data?.verification || []).map((row) => ({ name: t(`companyAdmin.verification.${row.name}`, VERIFICATION[row.name] || row.name), value: row.value }))} locale={locale} />
                        </ChartCard>
                    </ChartGrid>
                    <ChartGrid template="1fr 1fr">
                        <ChartCard title={t("companyStats.categories", "Pages by category")} height={360}>
                            <BarChartView data={(data?.categories || []).map((row) => ({ name: categoryLabel(t, row.name), value: row.value }))} locale={locale} layout="vertical" labelWidth={170} bars={[{ key: "value", name: t("companyStats.count", "Count"), color: "#7C3AED" }]} />
                        </ChartCard>
                        <ChartCard title={t("companyStats.cities", "Pages by city")} height={null}>
                            <RankedList items={(data?.cities || []).map((row) => ({ key: row.name, primary: row.name, value: row.value }))} color="#0891B2" />
                        </ChartCard>
                    </ChartGrid>
                    <ChartGrid template="1fr 1fr">
                        <ChartCard title={t("companyStats.mostViewed", "Most viewed")} height={null}>
                            <RankedList items={(data?.mostViewed || []).map((row) => ({ key: row.id, primary: row.name, value: row.value, onClick: openCompany(row.id) }))} color="#6366F1" />
                        </ChartCard>
                        <ChartCard title={t("companyStats.mostContacted", "Most contacted")} height={null}>
                            <RankedList items={(data?.mostContacted || []).map((row) => ({ key: row.id, primary: row.name, value: row.value, onClick: openCompany(row.id) }))} color="#16A34A" />
                        </ChartCard>
                    </ChartGrid>
                    <ChartCard title={t("companyStats.kinds", "Kinds of business")} height={300}>
                        <DonutChart data={(data?.kinds || []).map((row) => ({ name: kindLabel(t, row.name), value: row.value }))} locale={locale} />
                    </ChartCard>
                </Stack>
            )}
        </Box>
    );
}
