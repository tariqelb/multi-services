// src/Apps/DailyWorker/Admin/Statistics/WorkerMarketTab.jsx
//
// Daily worker › Statistics › Material market: listings for sale / rent,
// buy and rent requests, wanted ads and the offers they get, categories, and
// the categories people look for compared with what is available.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Stack } from "@mui/material";
import {
    HandymanOutlined,
    LocalOfferOutlined,
    PersonSearchOutlined,
    SellOutlined,
    ShoppingBagOutlined,
    StorefrontOutlined,
    Inventory2Outlined,
} from "@mui/icons-material";

import {
    BarChartView,
    ChartCard,
    ChartGrid,
    DonutChart,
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

export default function WorkerMarketTab() {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const labels = useStatLabels();
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData("/workers/admin/statistics/market", { range });

    if (loading && !data) return <LoadingState />;

    const summary = data?.summary || {};
    const byCategory = (rows = []) => rows.map((row) => ({ ...row, name: labels.category(row.name) }));

    return (
        <Stack spacing={3}>
            <SectionHeader
                icon={<StorefrontOutlined />}
                title={t("workerStats.market.title", "Material market")}
                subtitle={t("workerStats.market.subtitle", "Material for sale or rent, buy and rent requests, wanted ads and offers.")}
            >
                <RangeSelect value={range} onChange={setRange} />
                <RefreshButton onClick={reload} loading={loading} />
            </SectionHeader>

            <ErrorBanner error={error} />

            <KpiGrid>
                <StatCard
                    title={t("workerStats.market.materials", "New material listings")}
                    value={formatNumber(summary.materials?.value, locale)}
                    change={summary.materials?.change}
                    description={t("workerStats.market.saleRent", "{{sale}} for sale · {{rent}} for rent", {
                        sale: formatNumber(summary.forSale, locale),
                        rent: formatNumber(summary.forRent, locale),
                    })}
                    icon={<HandymanOutlined />}
                    color="#F97316"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.market.requests", "Buy / rent requests")}
                    value={formatNumber(summary.requests?.value, locale)}
                    change={summary.requests?.change}
                    description={t("workerStats.market.accepted", "{{rate}} accepted", { rate: formatPercent(summary.acceptedRate, locale) })}
                    icon={<ShoppingBagOutlined />}
                    color="#0891B2"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.market.wanted", "Wanted ads")}
                    value={formatNumber(summary.wanted?.value, locale)}
                    change={summary.wanted?.change}
                    description={t("workerStats.market.offersPerWanted", "{{value}} offers per ad", { value: formatDecimal(summary.offersPerWanted, locale) })}
                    icon={<PersonSearchOutlined />}
                    color="#9333EA"
                    locale={locale}
                />
                <StatCard
                    title={t("workerStats.market.offers", "Offers sent")}
                    value={formatNumber(summary.offers?.value, locale)}
                    change={summary.offers?.change}
                    description={t("workerStats.market.accepted", "{{rate}} accepted", { rate: formatPercent(summary.offersAcceptedRate, locale) })}
                    icon={<LocalOfferOutlined />}
                    color="#16A34A"
                    locale={locale}
                />
                <StatCard title={t("workerStats.market.available", "Material available now")} value={formatNumber(summary.availableNow, locale)} icon={<Inventory2Outlined />} color="#0D9488" locale={locale} />
                <StatCard title={t("workerStats.market.openWanted", "Wanted ads open now")} value={formatNumber(summary.openWanted, locale)} icon={<SellOutlined />} color="#EA580C" locale={locale} />
            </KpiGrid>

            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("workerStats.market.trend", "Listings, requests, wanted ads and offers")} height={300}>
                    <TrendChart
                        data={data?.trend || []}
                        locale={locale}
                        series={[
                            { key: "materials", name: t("workerStats.market.materials", "New material listings"), color: "#F97316" },
                            { key: "requests", name: t("workerStats.market.requests", "Buy / rent requests"), color: "#0891B2" },
                            { key: "wanted", name: t("workerStats.market.wanted", "Wanted ads"), color: "#9333EA" },
                            { key: "offers", name: t("workerStats.market.offers", "Offers sent"), color: "#16A34A" },
                        ]}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.market.requestKinds", "Requests: buy or rent")} height={300}>
                    <DonutChart data={(data?.requestKinds || []).map((row) => ({ name: labels.value(row.name), value: row.count }))} locale={locale} />
                </ChartCard>
            </ChartGrid>

            <ChartGrid>
                <ChartCard title={t("workerStats.market.categories", "New listings by category")} height={300}>
                    <BarChartView data={byCategory(data?.materialCategories)} bars={[{ key: "count", name: t("workerStats.market.materials", "New material listings"), color: "#F97316" }]} layout="vertical" labelWidth={150} locale={locale} />
                </ChartCard>
                <ChartCard title={t("workerStats.market.wantedCategories", "Wanted ads by category")} height={300}>
                    <BarChartView data={byCategory(data?.wantedCategories)} bars={[{ key: "count", name: t("workerStats.market.wanted", "Wanted ads"), color: "#9333EA" }]} layout="vertical" labelWidth={150} locale={locale} />
                </ChartCard>
            </ChartGrid>

            <ChartGrid>
                <ChartCard
                    title={t("workerStats.market.balance", "Looked for vs available")}
                    subtitle={t("workerStats.market.balanceHint", "Open wanted ads compared with the material available, per category.")}
                    height={320}
                >
                    <BarChartView
                        data={byCategory(data?.categoryBalance)}
                        bars={[
                            { key: "wanted", name: t("workerStats.market.openWanted", "Wanted ads open now"), color: "#9333EA" },
                            { key: "available", name: t("workerStats.market.available", "Material available now"), color: "#0D9488" },
                        ]}
                        layout="vertical"
                        labelWidth={150}
                        locale={locale}
                    />
                </ChartCard>
                <ChartCard title={t("workerStats.market.mostRequested", "Most requested material")} height={null}>
                    <RankedList
                        color="#0891B2"
                        emptyMessage={t("workerStats.empty", "Nothing in this period.")}
                        items={(data?.mostRequested || []).map((row) => ({
                            key: row.id,
                            primary: row.title,
                            secondary: [labels.category(row.category), labels.city(row.city)].filter(Boolean).join(" · "),
                            value: row.count,
                            onClick: () => window.open(row.link, "_blank", "noopener"),
                        }))}
                    />
                </ChartCard>
            </ChartGrid>

            <ChartCard title={t("workerStats.market.cities", "New listings by city")} height={300}>
                <BarChartView
                    data={(data?.materialCities || []).map((row) => ({ ...row, name: labels.city(row.name) }))}
                    bars={[{ key: "count", name: t("workerStats.market.materials", "New material listings"), color: "#0D9488" }]}
                    locale={locale}
                />
            </ChartCard>

        </Stack>
    );
}
