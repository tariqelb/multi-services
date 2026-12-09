// src/Apps/Delivery/Admin/Statistics/CourierCouriersTab.jsx
// Courier statistics › Couriers: new profiles, available now,
// vehicles and capacity, what they move, where they work, the most active
// and the most saved.

import { Stack } from "@mui/material";
import { BookmarkAddedOutlined, LocalOfferOutlined, LocalShippingOutlined, PersonAddAltOutlined, ScaleOutlined } from "@mui/icons-material";

import { BarChartView, ChartCard, ChartGrid, DonutChart, KpiGrid, RankedList, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { areaLabel, cityName, serviceLabel, vehicleLabel } from "../../courierFormat";
import CourierTabShell from "./CourierTabShell";

export default function CourierCouriersTab() {
    return (
        <CourierTabShell
            section="couriers"
            icon={<LocalShippingOutlined />}
            titleKey="deliveryStats.couriers.title"
            title="Couriers"
            subtitleKey="deliveryStats.couriers.subtitle"
            subtitle="Who publishes a vehicle, which vehicles, what they move, the most active."
        >
            {({ data, t, locale, lang }) => {
                const kpis = data.kpis || {};
                const stock = data.couriers || {};
                const share = (value) => (stock.active ? Math.round((value / stock.active) * 1000) / 10 : 0);
                return (
                    <>
                        <KpiGrid columns={4}>
                            <StatCard title={t("deliveryStats.kpis.newCouriers", "New delivery men")} value={formatNumber(kpis.newCouriers?.value, locale)} change={kpis.newCouriers?.change} icon={<PersonAddAltOutlined />} color="#0D9488" locale={locale} />
                            <StatCard
                                title={t("deliveryStats.couriers.active", "Published delivery men")}
                                value={formatNumber(stock.active, locale)}
                                description={t("deliveryStats.couriers.total", "{{count}} profiles in total", { count: stock.total || 0 })}
                                icon={<LocalShippingOutlined />}
                                color="#0891B2"
                                locale={locale}
                            />
                            <StatCard
                                title={t("deliveryStats.couriers.capacity", "Total capacity")}
                                value={t("deliveryApp.tons", "{{value}} t", { value: formatNumber(Math.round((stock.totalCapacityKg || 0) / 100) / 10, locale) })}
                                icon={<ScaleOutlined />}
                                color="#7C3AED"
                                locale={locale}
                            />
                            <StatCard title={t("deliveryStats.kpis.offers", "Prices sent")} value={formatNumber(kpis.offers?.value, locale)} change={kpis.offers?.change} icon={<LocalOfferOutlined />} color="#CA8A04" locale={locale} />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("deliveryStats.couriers.trend", "New delivery men over time")} height={300}>
                                <TrendChart data={stock.trend || []} locale={locale} series={[{ key: "newCouriers", name: t("deliveryStats.kpis.newCouriers", "New delivery men"), color: "#0D9488" }]} />
                            </ChartCard>
                            <ChartCard title={t("deliveryStats.couriers.profiles", "Profiles")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("deliveryStats.couriers.availableRate", "Available now")} value={share(stock.availableNow)} color="#16A34A" locale={locale} />
                                    <RateBar label={t("deliveryStats.couriers.buyForMeRate", "Buy for clients")} value={share(stock.buyForMe)} color="#DB2777" locale={locale} />
                                    <RateBar label={t("deliveryStats.couriers.photosRate", "With photos of the vehicle")} value={share(stock.withPhotos)} color="#7C3AED" locale={locale} />
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="1fr 1fr">
                            <ChartCard title={t("deliveryStats.couriers.vehicles", "Vehicles")} height={340}>
                                <BarChartView
                                    layout="vertical"
                                    labelWidth={150}
                                    locale={locale}
                                    data={(stock.vehicles || []).map((row) => ({ name: vehicleLabel(t, row.name), value: row.value }))}
                                    bars={[{ key: "value", name: t("deliveryStats.couriers.count", "Delivery men"), color: "#0891B2" }]}
                                />
                            </ChartCard>
                            <ChartCard title={t("deliveryStats.couriers.services", "What they move")} height={340}>
                                <BarChartView
                                    layout="vertical"
                                    labelWidth={150}
                                    locale={locale}
                                    data={(stock.services || []).map((row) => ({ name: serviceLabel(t, row.name), value: row.value }))}
                                    bars={[{ key: "value", name: t("deliveryStats.couriers.count", "Delivery men"), color: "#0E7490" }]}
                                />
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="1fr 1fr 1fr">
                            <ChartCard title={t("deliveryStats.couriers.areas", "Where they work")} height={300}>
                                <DonutChart data={(stock.areas || []).map((row) => ({ name: areaLabel(t, row.name), value: row.value }))} locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("deliveryStats.couriers.top", "Most active delivery men")} height={null}>
                                <RankedList
                                    color="#0891B2"
                                    emptyMessage={t("deliveryStats.couriers.noJobs", "No job in this period.")}
                                    items={(stock.top || []).map((row) => ({
                                        key: row.id,
                                        primary: row.name,
                                        secondary: [cityName(row.city, lang), vehicleLabel(t, row.vehicleType), t("deliveryStats.couriers.topLine", "{{delivered}} delivered · {{earnings}} MAD", { delivered: row.delivered, earnings: formatNumber(row.earnings, locale) })].filter(Boolean).join(" · "),
                                        value: row.jobs,
                                        onClick: () => window.open(row.link, "_blank", "noopener"),
                                    }))}
                                />
                            </ChartCard>
                            <ChartCard title={t("deliveryStats.couriers.mostSaved", "Most saved delivery men")} height={null}>
                                <RankedList
                                    color="#0E7490"
                                    emptyMessage={t("deliveryStats.couriers.noSaves", "No delivery man saved in this period.")}
                                    items={(stock.mostSaved || []).map((row) => ({
                                        key: row.id,
                                        primary: row.name,
                                        secondary: [cityName(row.city, lang), t("deliveryStats.couriers.savers", "{{count}} clients", { count: row.savers })].join(" · "),
                                        value: row.saves,
                                        onClick: () => window.open(row.link, "_blank", "noopener"),
                                    }))}
                                />
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 1, color: "text.secondary" }}>
                                    <BookmarkAddedOutlined fontSize="small" />
                                    <span style={{ fontSize: 12 }}>{t("deliveryStats.couriers.saversTotal", "{{count}} clients saved delivery men in this period", { count: stock.savers || 0 })}</span>
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                    </>
                );
            }}
        </CourierTabShell>
    );
}
