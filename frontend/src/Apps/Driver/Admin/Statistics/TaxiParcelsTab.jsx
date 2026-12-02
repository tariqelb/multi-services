// src/Apps/Driver/Admin/Statistics/TaxiParcelsTab.jsx
// Taxi statistics › Parcels: parcels sent with a taxi going that way.

import { Stack } from "@mui/material";
import { Inventory2Outlined, LocalShippingOutlined, PaidOutlined, WarningAmberOutlined } from "@mui/icons-material";

import { ChartCard, ChartGrid, DonutChart, KpiGrid, RankedList, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { cityName } from "../../driverFormat";
import TaxiTabShell from "./TaxiTabShell";

const PARCEL = "#7C3AED";

export default function TaxiParcelsTab() {
    return (
        <TaxiTabShell section="parcels" icon={<Inventory2Outlined />} titleKey="taxiStats.parcels.title" title="Parcels by taxi" subtitleKey="taxiStats.parcels.subtitle" subtitle="Clients who send a parcel with a taxi going that way, in the city or to another city.">
            {({ data, t, locale, lang }) => {
                const kpis = data.kpis || {};
                const parcels = data.parcels || {};
                return (
                    <>
                        <KpiGrid columns={4}>
                            <StatCard title={t("taxiStats.kpis.parcels", "Parcel requests")} value={formatNumber(kpis.parcels?.value, locale)} change={kpis.parcels?.change} icon={<Inventory2Outlined />} color={PARCEL} locale={locale} />
                            <StatCard
                                title={t("taxiStats.parcels.delivered", "Parcels delivered")}
                                value={formatNumber(parcels.delivered, locale)}
                                description={t("taxiStats.parcels.acceptedLine", "{{count}} with a driver", { count: parcels.accepted || 0 })}
                                icon={<LocalShippingOutlined />}
                                color="#16A34A"
                                locale={locale}
                            />
                            <StatCard
                                title={t("taxiStats.parcels.averagePrice", "Average price")}
                                value={parcels.averagePrice == null ? "—" : `${formatNumber(parcels.averagePrice, locale)} ${t("driverApp.currency", "MAD")}`}
                                icon={<PaidOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                            <StatCard
                                title={t("taxiStats.parcels.intercity", "To another city")}
                                value={formatNumber(parcels.intercity, locale)}
                                description={t("taxiStats.parcels.fragileLine", "{{count}} fragile", { count: parcels.fragile || 0 })}
                                icon={<WarningAmberOutlined />}
                                color="#9333EA"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("taxiStats.parcels.trend", "Parcel requests over time")} height={300}>
                                <TrendChart data={parcels.trend || []} locale={locale} series={[{ key: "parcels", name: t("taxiStats.kpis.parcels", "Parcel requests"), color: PARCEL }]} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.parcels.rates", "What happens to parcels")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("taxiStats.parcels.acceptRate", "Parcels with a driver")} value={parcels.acceptRate} color="#16A34A" locale={locale} />
                                    <RateBar label={t("taxiStats.parcels.deliveredRate", "Delivered (of those with a driver)")} value={parcels.deliveredRate} color={PARCEL} locale={locale} />
                                    <RateBar
                                        label={t("taxiStats.parcels.unmetRate", "No driver in time")}
                                        value={parcels.requests ? Math.round((parcels.unmet / parcels.requests) * 1000) / 10 : 0}
                                        color="#DC2626"
                                        locale={locale}
                                    />
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="5fr 7fr">
                            <ChartCard title={t("taxiStats.parcels.sizes", "Parcel sizes")} height={300}>
                                <DonutChart data={(parcels.sizes || []).map((row) => ({ name: t(`driverApp.parcel.sizeShort.${row.name}`, row.name), value: row.value }))} locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.parcels.routes", "Where parcels go")} height={null}>
                                <RankedList
                                    color={PARCEL}
                                    emptyMessage={t("taxiStats.parcels.none", "No parcel in this period.")}
                                    items={(parcels.routes || []).map((row) => ({
                                        key: `${row.from}-${row.to}`,
                                        primary: row.from === row.to ? cityName(row.from, lang) : `${cityName(row.from, lang)} → ${cityName(row.to, lang)}`,
                                        secondary: t("taxiStats.parcels.routeLine", "{{count}} with a driver", { count: row.accepted }),
                                        value: row.count,
                                    }))}
                                />
                            </ChartCard>
                        </ChartGrid>
                    </>
                );
            }}
        </TaxiTabShell>
    );
}
