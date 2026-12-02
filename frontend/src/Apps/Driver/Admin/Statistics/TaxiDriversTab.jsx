// src/Apps/Driver/Admin/Statistics/TaxiDriversTab.jsx
// Taxi statistics › Drivers: new profiles, drivers online, where they drive,
// who carries parcels, and the most active drivers of the period.

import { Stack } from "@mui/material";
import { InfoOutlined, LocalOfferOutlined, LocalTaxiOutlined, PersonAddAltOutlined, SensorsOutlined } from "@mui/icons-material";

import { ChartCard, ChartGrid, DonutChart, KpiGrid, RankedList, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { areaLabel, cityName } from "../../driverFormat";
import TaxiTabShell from "./TaxiTabShell";

export default function TaxiDriversTab() {
    return (
        <TaxiTabShell section="drivers" icon={<LocalTaxiOutlined />} titleKey="taxiStats.drivers.title" title="Taxi drivers" subtitleKey="taxiStats.drivers.subtitle" subtitle="New drivers, who is online, where they drive and the most active drivers.">
            {({ data, t, locale, lang }) => {
                const kpis = data.kpis || {};
                const drivers = data.drivers || {};
                const share = (value) => (drivers.active ? Math.round((value / drivers.active) * 1000) / 10 : 0);
                return (
                    <>
                        <KpiGrid columns={4}>
                            <StatCard title={t("taxiStats.kpis.newDrivers", "New driver profiles")} value={formatNumber(kpis.newDrivers?.value, locale)} change={kpis.newDrivers?.change} icon={<PersonAddAltOutlined />} color="#0D9488" locale={locale} />
                            <StatCard
                                title={t("taxiStats.drivers.active", "Published drivers")}
                                value={formatNumber(drivers.active, locale)}
                                description={t("taxiStats.drivers.totalLine", "{{count}} profiles in total", { count: drivers.total || 0 })}
                                icon={<LocalTaxiOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                            <StatCard title={t("taxiStats.kpis.onlineNow", "Drivers online now")} value={formatNumber(drivers.onlineNow, locale)} icon={<SensorsOutlined />} color="#16A34A" locale={locale} />
                            <StatCard
                                title={t("taxiStats.drivers.answering", "Drivers who sent prices")}
                                value={formatNumber(drivers.answering, locale)}
                                description={t("taxiStats.drivers.offersLine", "{{count}} prices sent", { count: kpis.offers?.value || 0 })}
                                icon={<LocalOfferOutlined />}
                                color="#2563EB"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("taxiStats.drivers.trend", "New driver profiles over time")} height={300}>
                                <TrendChart data={drivers.trend || []} locale={locale} series={[{ key: "newDrivers", name: t("taxiStats.kpis.newDrivers", "New driver profiles"), color: "#0D9488" }]} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.drivers.profiles", "Driver profiles")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("taxiStats.drivers.onlineRate", "Online now")} value={share(drivers.onlineNow)} color="#16A34A" locale={locale} />
                                    <RateBar label={t("taxiStats.drivers.parcelRate", "Carry parcels")} value={share(drivers.acceptParcels)} color="#7C3AED" locale={locale} />
                                    <RateBar label={t("taxiStats.drivers.photoRate", "With photos of the taxi")} value={share(drivers.withPhotos)} color="#0891B2" locale={locale} />
                                    <RateBar label={t("taxiStats.drivers.offerAcceptRate", "Prices accepted by clients")} value={drivers.offerAcceptRate} color="#CA8A04" locale={locale} />
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="5fr 7fr">
                            <ChartCard title={t("taxiStats.drivers.areas", "Where drivers work")} height={300}>
                                <DonutChart data={(drivers.serviceAreas || []).map((row) => ({ name: areaLabel(t, row.name), value: row.value }))} locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.drivers.top", "Most active drivers")} height={null}>
                                <RankedList
                                    color="#CA8A04"
                                    emptyMessage={t("taxiStats.drivers.none", "No ride taken in this period.")}
                                    items={(drivers.top || []).map((row) => ({
                                        key: row.id,
                                        primary: row.name || "—",
                                        secondary: [
                                            cityName(row.city, lang),
                                            t("taxiStats.drivers.topLine", "{{completed}} completed · {{parcels}} parcels · {{earnings}} MAD", { completed: row.completed, parcels: row.parcels, earnings: formatNumber(row.earnings, locale) }),
                                        ]
                                            .filter(Boolean)
                                            .join(" · "),
                                        value: row.rides,
                                        onClick: row.link ? () => window.open(row.link, "_blank", "noopener") : undefined,
                                    }))}
                                />
                            </ChartCard>
                        </ChartGrid>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "text.secondary" }}>
                            <InfoOutlined fontSize="small" />
                            <span style={{ fontSize: 12 }}>{t("taxiStats.drivers.note", "Earnings: prices of the rides completed in the period (paid to the driver in cash).")}</span>
                        </Stack>
                    </>
                );
            }}
        </TaxiTabShell>
    );
}
