// src/Apps/Restaurants/Admin/RestaurantStatisticsPage.jsx
// Admin › Snacks & Restaurants › Statistics (/admin/restaurants/statistics):
// pages (new, visible, on the map, delivering), dishes, how much clients look
// at them and contact them, visits confirmed by the restaurants ("Served"),
// reviews, cuisines, cities, kinds, the most viewed and the most contacted.
// API: GET /api/restaurant/admin/statistics/overview?range=

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Stack } from "@mui/material";
import { BookmarkAddedOutlined, DeliveryDiningOutlined, InsightsOutlined, MapOutlined, PersonAddAltOutlined, RestaurantMenuOutlined, StarBorderOutlined, TaskAltOutlined, TouchAppOutlined, VisibilityOutlined } from "@mui/icons-material";

import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import { BarChartView, ChartCard, ChartGrid, DonutChart, ErrorBanner, KpiGrid, LoadingState, RangeSelect, RankedList, RefreshButton, StatCard, TrendChart, useAnalyticsData } from "../../../Components/Analytics/AnalyticsUI";
import { formatNumber, getLocale } from "../../../Components/Analytics/analyticsUtils";
import { COLOR, cuisineLabel, kindLabel } from "../restaurantFormat";

const openRestaurant = (id) => () => window.open(`/restaurants/${id}`, "_blank");

export default function RestaurantStatisticsPage() {
    const { t, i18n } = useTranslation();
    const locale = getLocale(i18n.language);
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData("/restaurant/admin/statistics/overview", { range });
    const kpis = data?.kpis || {};
    const stock = data?.stock || {};

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<InsightsOutlined />}
                title={t("restaurantStats.title", "Snacks & Restaurants statistics")}
                subtitle={t("restaurantStats.subtitle", "Restaurant pages, their menus, how much clients look at them and contact them, and the orders the restaurants confirmed.")}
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
                        <StatCard title={t("restaurantStats.kpis.newRestaurants", "New restaurant pages")} value={formatNumber(kpis.newRestaurants?.value, locale)} change={kpis.newRestaurants?.change} icon={<PersonAddAltOutlined />} color={COLOR} locale={locale} />
                        <StatCard
                            title={t("restaurantStats.kpis.restaurants", "Visible restaurant pages")}
                            value={formatNumber(stock.restaurants, locale)}
                            description={t("restaurantStats.kpis.hiddenBlocked", "{{hidden}} hidden · {{blocked}} blocked", { hidden: stock.hidden || 0, blocked: stock.blocked || 0 })}
                            icon={<VisibilityOutlined />}
                            color="#2563EB"
                            locale={locale}
                        />
                        <StatCard title={t("restaurantStats.kpis.onMap", "On the map")} value={formatNumber(stock.onMap, locale)} description={t("restaurantStats.kpis.delivery", "{{count}} deliver", { count: stock.delivery || 0 })} icon={<MapOutlined />} color="#16A34A" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.dishes", "Dishes online")} value={formatNumber(stock.dishes, locale)} icon={<RestaurantMenuOutlined />} color="#EA580C" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.contacts", "Clients who contacted")} value={formatNumber(kpis.contacts?.value, locale)} change={kpis.contacts?.change} description={t("restaurantStats.kpis.contactsHint", "Signed-in clients, from a restaurant page")} icon={<TouchAppOutlined />} color="#16A34A" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.served", "Orders confirmed (Served)")} value={formatNumber(kpis.served?.value, locale)} change={kpis.served?.change} icon={<TaskAltOutlined />} color="#0891B2" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.reviews", "Reviews")} value={formatNumber(kpis.reviews?.value, locale)} change={kpis.reviews?.change} icon={<StarBorderOutlined />} color="#F59E0B" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.saves", "Restaurants saved")} value={formatNumber(kpis.saves?.value, locale)} change={kpis.saves?.change} icon={<BookmarkAddedOutlined />} color="#CA8A04" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.views", "Page views (all time)")} value={formatNumber(stock.views, locale)} icon={<VisibilityOutlined />} color="#6366F1" locale={locale} />
                        <StatCard title={t("restaurantStats.kpis.clicks", "Contact clicks (all time)")} value={formatNumber(stock.contactClicks, locale)} icon={<DeliveryDiningOutlined />} color="#DB2777" locale={locale} />
                    </KpiGrid>
                    <ChartCard title={t("restaurantStats.trend", "Contacts, confirmed orders, new pages")} height={320}>
                        <TrendChart
                            data={data?.trend || []}
                            locale={locale}
                            series={[
                                { key: "contacts", name: t("restaurantStats.kpis.contacts", "Clients who contacted"), color: "#16A34A" },
                                { key: "served", name: t("restaurantStats.kpis.served", "Orders confirmed (Served)"), color: "#0891B2" },
                                { key: "restaurants", name: t("restaurantStats.kpis.newRestaurants", "New restaurant pages"), color: COLOR },
                            ]}
                        />
                    </ChartCard>
                    <ChartGrid template="1fr 1fr">
                        <ChartCard title={t("restaurantStats.cuisines", "Pages by cuisine")} height={360}>
                            <BarChartView data={(data?.cuisines || []).map((row) => ({ name: cuisineLabel(t, row.name), value: row.value }))} locale={locale} layout="vertical" labelWidth={150} bars={[{ key: "value", name: t("restaurantStats.count", "Count"), color: COLOR }]} />
                        </ChartCard>
                        <ChartCard title={t("restaurantStats.cities", "Pages by city")} height={null}>
                            <RankedList items={(data?.cities || []).map((row) => ({ key: row.name, primary: row.name, value: row.value }))} color="#0891B2" />
                        </ChartCard>
                    </ChartGrid>
                    <ChartGrid template="1fr 1fr">
                        <ChartCard title={t("restaurantStats.mostViewed", "Most viewed")} height={null}>
                            <RankedList items={(data?.mostViewed || []).map((row) => ({ key: row.id, primary: row.name, value: row.value, onClick: openRestaurant(row.id) }))} color="#6366F1" />
                        </ChartCard>
                        <ChartCard title={t("restaurantStats.mostContacted", "Most contacted")} height={null}>
                            <RankedList items={(data?.mostContacted || []).map((row) => ({ key: row.id, primary: row.name, value: row.value, onClick: openRestaurant(row.id) }))} color="#16A34A" />
                        </ChartCard>
                    </ChartGrid>
                    <ChartCard title={t("restaurantStats.kinds", "Kinds of place")} height={300}>
                        <DonutChart data={(data?.kinds || []).map((row) => ({ name: kindLabel(t, row.name), value: row.value }))} locale={locale} />
                    </ChartCard>
                </Stack>
            )}
        </Box>
    );
}
