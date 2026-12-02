// src/Apps/Driver/Admin/Statistics/TaxiOverviewTab.jsx
// Taxi statistics › Overview: the main numbers, requests and rides over time,
// how requests end, what clients ask for (ride now, booked, parcel).

import { Box, Stack, Typography } from "@mui/material";
import {
    CampaignOutlined,
    CancelOutlined,
    ChatBubbleOutlineOutlined,
    DashboardOutlined,
    DoneAllOutlined,
    EventAvailableOutlined,
    FavoriteBorderOutlined,
    FlagOutlined,
    ForkRightOutlined,
    HourglassDisabledOutlined,
    Inventory2Outlined,
    LocalOfferOutlined,
    LocalTaxiOutlined,
    PersonAddAltOutlined,
    WrongLocationOutlined,
} from "@mui/icons-material";

import { ChartCard, ChartGrid, DonutChart, KpiGrid, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import TaxiTabShell from "./TaxiTabShell";

const KPIS = [
    { key: "requests", label: "Taxi requests", icon: <CampaignOutlined />, color: "#2563EB" },
    { key: "completed", label: "Rides completed", icon: <DoneAllOutlined />, color: "#16A34A" },
    { key: "unmet", label: "No taxi in time", icon: <HourglassDisabledOutlined />, color: "#DC2626", inverse: true },
    { key: "noDriver", label: "No driver in the city", icon: <WrongLocationOutlined />, color: "#B91C1C", inverse: true },
    { key: "parcels", label: "Parcel requests", icon: <Inventory2Outlined />, color: "#7C3AED" },
    { key: "scheduled", label: "Booked rides", icon: <EventAvailableOutlined />, color: "#0891B2" },
    { key: "offers", label: "Prices sent by drivers", icon: <LocalOfferOutlined />, color: "#CA8A04" },
    { key: "messages", label: "Messages", icon: <ChatBubbleOutlineOutlined />, color: "#2563EB" },
    { key: "newDrivers", label: "New driver profiles", icon: <PersonAddAltOutlined />, color: "#0D9488" },
    { key: "sharedTrips", label: "Shared trips posted", icon: <ForkRightOutlined />, color: "#9333EA" },
    { key: "favorites", label: "Drivers added to favourites", icon: <FavoriteBorderOutlined />, color: "#E11D48" },
    { key: "cancelled", label: "Cancelled", icon: <CancelOutlined />, color: "#64748B", inverse: true },
    { key: "reports", label: "Reports", icon: <FlagOutlined />, color: "#EA580C", inverse: true },
];
const FUNNEL_COLORS = ["#2563EB", "#CA8A04", "#16A34A"];

export default function TaxiOverviewTab() {
    return (
        <TaxiTabShell section="overview" icon={<DashboardOutlined />} titleKey="taxiStats.overviewTab.title" title="Taxi overview" subtitleKey="taxiStats.overviewTab.subtitle" subtitle="Requests, rides, parcels and bookings of the period, and the drivers online now.">
            {({ data, t, locale }) => {
                const kpis = data.kpis || {};
                const ratios = data.ratios || {};
                const stock = data.stock || {};
                const top = data.funnel?.[0]?.value || 0;
                return (
                    <>
                        <KpiGrid columns={4}>
                            {KPIS.map((item) => (
                                <StatCard
                                    key={item.key}
                                    title={t(`taxiStats.kpis.${item.key}`, item.label)}
                                    value={formatNumber(kpis[item.key]?.value, locale)}
                                    change={kpis[item.key]?.change}
                                    inverse={item.inverse}
                                    icon={item.icon}
                                    color={item.color}
                                    locale={locale}
                                />
                            ))}
                            <StatCard
                                title={t("taxiStats.kpis.onlineNow", "Drivers online now")}
                                value={`${formatNumber(stock.onlineNow, locale)} / ${formatNumber(stock.drivers, locale)}`}
                                description={t("taxiStats.kpis.blocked", "{{count}} blocked · {{reports}} open reports", { count: stock.blocked || 0, reports: stock.openReports || 0 })}
                                icon={<LocalTaxiOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                            <StatCard
                                title={t("taxiStats.overviewTab.seats", "Shared-trip places booked")}
                                value={formatNumber(stock.bookedSeats, locale)}
                                icon={<ForkRightOutlined />}
                                color="#9333EA"
                                locale={locale}
                            />
                            <StatCard
                                title={t("taxiStats.offersPerRequestShort", "Prices per request")}
                                value={formatNumber(ratios.offersPerRequest, locale)}
                                icon={<LocalOfferOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                        </KpiGrid>

                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("taxiStats.overviewTab.trend", "Requests, rides, parcels and bookings")} height={320}>
                                <TrendChart
                                    data={data.trend || []}
                                    locale={locale}
                                    series={[
                                        { key: "requests", name: t("taxiStats.kpis.requests", "Taxi requests"), color: "#2563EB" },
                                        { key: "completed", name: t("taxiStats.kpis.completed", "Rides completed"), color: "#16A34A" },
                                        { key: "unmet", name: t("taxiStats.kpis.unmet", "No taxi in time"), color: "#DC2626" },
                                        { key: "parcels", name: t("taxiStats.kpis.parcels", "Parcel requests"), color: "#7C3AED" },
                                        { key: "scheduled", name: t("taxiStats.kpis.scheduled", "Booked rides"), color: "#0891B2" },
                                    ]}
                                />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.overviewTab.funnel", "From request to ride")} height={null}>
                                <Stack spacing={1.5}>
                                    {(data.funnel || []).map((step, index) => (
                                        <Box key={step.name}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>{t(`taxiStats.funnel.${step.name}`, step.name)}</Typography>
                                            <Box sx={{ height: 34, borderRadius: 2, bgcolor: "action.hover", overflow: "hidden" }}>
                                                <Box sx={{ width: `${top ? Math.max(6, (step.value / top) * 100) : 6}%`, height: "100%", bgcolor: FUNNEL_COLORS[index], color: "#fff", fontWeight: 800, display: "flex", alignItems: "center", px: 1.5 }}>
                                                    {formatNumber(step.value, locale)}
                                                </Box>
                                            </Box>
                                        </Box>
                                    ))}
                                    <RateBar label={t("taxiStats.acceptRate", "Requests with a taxi")} value={ratios.acceptRate} color="#16A34A" locale={locale} />
                                    <RateBar label={t("taxiStats.unmetRate", "No taxi in time")} value={ratios.unmetRate} color="#DC2626" locale={locale} />
                                    <RateBar label={t("taxiStats.noDriverRate", "No driver in the city at all")} value={ratios.noDriverRate} color="#B91C1C" locale={locale} />
                                </Stack>
                            </ChartCard>
                        </ChartGrid>

                        <ChartGrid template="1fr 1fr">
                            <ChartCard title={t("taxiStats.overviewTab.mix", "What clients ask for")} height={300}>
                                <DonutChart data={(data.mix || []).map((row) => ({ name: t(`taxiStats.mix.${row.name}`, row.name), value: row.value }))} locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.rates", "How requests end")} height={300}>
                                <DonutChart data={(data.status || []).map((row) => ({ name: t(`taxiStats.status.${row.name}`, row.name), value: row.value }))} locale={locale} />
                            </ChartCard>
                        </ChartGrid>
                    </>
                );
            }}
        </TaxiTabShell>
    );
}
