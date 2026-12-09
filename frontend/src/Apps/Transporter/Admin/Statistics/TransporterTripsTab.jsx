// src/Apps/Transporter/Admin/Statistics/TransporterTripsTab.jsx
// Transporter statistics › Return trips: trips posted with free space, the
// bookings and how many were accepted and delivered, the routes, prices per
// kg, the route alerts of clients and the routes clients ask for.

import { Stack, Typography } from "@mui/material";
import {
    CampaignOutlined,
    ConfirmationNumberOutlined,
    DoneAllOutlined,
    HandshakeOutlined,
    NotificationsActiveOutlined,
    PaidOutlined,
    PhoneInTalkOutlined,
    ScaleOutlined,
    SwapHorizOutlined,
    ThumbDownOffAltOutlined,
} from "@mui/icons-material";

import { ChartCard, ChartGrid, DonutChart, KpiGrid, RankedList, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { bookingStatusLabel, cityName, tripPriceModeLabel } from "../../transporterFormat";
import TransporterTabShell from "./TransporterTabShell";

const KPIS = [
    { key: "trips", label: "Return trips posted", icon: <SwapHorizOutlined />, color: "#CA8A04" },
    { key: "bookings", label: "Bookings", icon: <ConfirmationNumberOutlined />, color: "#2563EB" },
    { key: "accepted", label: "Bookings accepted", icon: <HandshakeOutlined />, color: "#0891B2" },
    { key: "delivered", label: "Delivered from a trip", icon: <DoneAllOutlined />, color: "#16A34A" },
    { key: "refused", label: "Bookings refused", icon: <ThumbDownOffAltOutlined />, color: "#DC2626", inverse: true },
    { key: "alertsNew", label: "New route alerts", icon: <NotificationsActiveOutlined />, color: "#7C3AED" },
];

export default function TransporterTripsTab() {
    return (
        <TransporterTabShell
            section="trips"
            icon={<SwapHorizOutlined />}
            titleKey="transporterStats.trips.title"
            title="Return trips"
            subtitleKey="transporterStats.trips.subtitle"
            subtitle="Trucks and vans with free space between cities: trips posted, bookings, routes and the routes clients wait for."
        >
            {({ data, t, locale, lang }) => {
                const kpis = data.kpis || {};
                const ratios = data.ratios || {};
                const totals = data.totals || {};
                const kg = data.pricePerKg || {};
                const route = (row) => `${row.from === "*" ? t("transporterApp.trips.anyCity", "any city") : cityName(row.from, lang)} → ${row.to === "*" ? t("transporterApp.trips.anyCity", "any city") : cityName(row.to, lang)}`;
                return (
                    <>
                        <KpiGrid columns={4}>
                            {KPIS.map((item) => (
                                <StatCard
                                    key={item.key}
                                    title={t(`transporterStats.trips.kpis.${item.key}`, item.label)}
                                    value={formatNumber(kpis[item.key]?.value, locale)}
                                    change={kpis[item.key]?.change}
                                    inverse={item.inverse}
                                    icon={item.icon}
                                    color={item.color}
                                    locale={locale}
                                />
                            ))}
                            <StatCard title={t("transporterStats.trips.contacts", "Calls and WhatsApp")} value={formatNumber(totals.contacts, locale)} description={t("transporterStats.trips.contactsHint", "{{value}} per trip", { value: formatNumber(ratios.contactsPerTrip, locale) })} icon={<PhoneInTalkOutlined />} color="#16A34A" locale={locale} />
                            <StatCard title={t("transporterStats.trips.alerted", "Clients told of a trip")} value={formatNumber(totals.alerted, locale)} description={t("transporterStats.trips.activeAlerts", "{{count}} route alerts on", { count: totals.activeAlerts || 0 })} icon={<CampaignOutlined />} color="#7C3AED" locale={locale} />
                            <StatCard title={t("transporterStats.trips.kgFilled", "Free kg booked")} value={`${formatNumber(totals.bookedKg, locale)} / ${formatNumber(totals.freeKg, locale)} kg`} icon={<ScaleOutlined />} color="#0E7490" locale={locale} />
                            <StatCard
                                title={t("transporterStats.trips.value", "Value delivered from trips")}
                                value={`${formatNumber(totals.deliveredValue, locale)} ${t("transporterApp.currency", "MAD")}`}
                                description={kg.average != null ? t("transporterStats.trips.perKg", "{{value}} MAD per kg on average", { value: formatNumber(kg.average, locale) }) : ""}
                                icon={<PaidOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("transporterStats.trips.trend", "Trips and bookings")} height={300}>
                                <TrendChart
                                    data={data.trend || []}
                                    locale={locale}
                                    series={[
                                        { key: "trips", name: t("transporterStats.trips.kpis.trips", "Return trips posted"), color: "#CA8A04" },
                                        { key: "bookings", name: t("transporterStats.trips.kpis.bookings", "Bookings"), color: "#2563EB" },
                                        { key: "accepted", name: t("transporterStats.trips.kpis.accepted", "Bookings accepted"), color: "#16A34A" },
                                    ]}
                                />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.trips.rates", "How trips fill")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("transporterStats.trips.filledTrips", "Trips with at least one accepted booking")} value={ratios.filledTrips} color="#16A34A" locale={locale} />
                                    <RateBar label={t("transporterStats.trips.acceptRate", "Bookings accepted")} value={ratios.acceptRate} color="#0891B2" locale={locale} />
                                    <RateBar label={t("transporterStats.trips.kgFilledRate", "Free kg booked")} value={ratios.kgFilled} color="#0E7490" locale={locale} />
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("transporterStats.trips.perTrip", "{{value}} bookings per trip · {{weekly}} weekly trips", { value: formatNumber(ratios.bookingsPerTrip, locale), weekly: totals.weekly || 0 })}
                                    </Typography>
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="1fr 1fr">
                            <ChartCard title={t("transporterStats.trips.routes", "Routes of the trips")} height={null}>
                                <RankedList
                                    color="#CA8A04"
                                    emptyMessage={t("transporterStats.none", "Nothing in this period.")}
                                    items={(data.routes || []).map((row) => ({ key: `${row.from}-${row.to}`, primary: route(row), secondary: t("transporterStats.trips.routeLine", "{{bookings}} bookings · {{accepted}} accepted", { bookings: row.bookings, accepted: row.accepted }), value: row.trips }))}
                                />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.trips.demandRoutes", "Routes clients ask for (requests)")} height={null}>
                                <RankedList
                                    color="#7C3AED"
                                    emptyMessage={t("transporterStats.none", "Nothing in this period.")}
                                    items={(data.demandRoutes || []).map((row) => ({ key: `${row.from}-${row.to}`, primary: route(row), secondary: t("transporterStats.trips.demandLine", "{{count}} not answered", { count: row.unmet }), value: row.count }))}
                                />
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="1fr 1fr 1fr">
                            <ChartCard title={t("transporterStats.trips.bookingStatus", "Bookings by status")} height={260}>
                                <DonutChart locale={locale} data={(data.bookingStatus || []).map((row) => ({ name: bookingStatusLabel(t, row.name), value: row.value }))} />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.trips.priceModes", "How transporters price")} height={260}>
                                <DonutChart locale={locale} data={(data.priceModes || []).map((row) => ({ name: tripPriceModeLabel(t, row.name), value: row.value }))} />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.trips.alertRoutes", "Route alerts of clients")} height={null}>
                                <RankedList color="#7C3AED" emptyMessage={t("transporterStats.trips.noAlerts", "No route alert.")} items={(data.alertRoutes || []).map((row) => ({ key: `${row.from}-${row.to}`, primary: route(row), value: row.count }))} />
                            </ChartCard>
                        </ChartGrid>
                    </>
                );
            }}
        </TransporterTabShell>
    );
}
