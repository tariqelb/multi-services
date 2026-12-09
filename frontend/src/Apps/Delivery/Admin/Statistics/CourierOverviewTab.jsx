// src/Apps/Delivery/Admin/Statistics/CourierOverviewTab.jsx
// Courier statistics › Overview: the main numbers, requests and
// deliveries over time, from request to delivery, how requests end.

import { Box, Stack, Typography } from "@mui/material";
import {
    BookmarkAddedOutlined,
    CampaignOutlined,
    CancelOutlined,
    ChatBubbleOutlineOutlined,
    DashboardOutlined,
    DoneAllOutlined,
    HandshakeOutlined,
    HourglassDisabledOutlined,
    LocalOfferOutlined,
    LocalShippingOutlined,
    PaidOutlined,
    PersonAddAltOutlined,
    StarBorderOutlined,
    WrongLocationOutlined,
} from "@mui/icons-material";

import { ChartCard, ChartGrid, DonutChart, KpiGrid, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import CourierTabShell from "./CourierTabShell";

const KPIS = [
    { key: "requests", label: "Delivery requests", icon: <CampaignOutlined />, color: "#2563EB" },
    { key: "accepted", label: "With a courier", icon: <HandshakeOutlined />, color: "#0891B2" },
    { key: "delivered", label: "Delivered", icon: <DoneAllOutlined />, color: "#16A34A" },
    { key: "unmet", label: "No price accepted in time", icon: <HourglassDisabledOutlined />, color: "#DC2626", inverse: true },
    { key: "noCourier", label: "No courier for it", icon: <WrongLocationOutlined />, color: "#B91C1C", inverse: true },
    { key: "offers", label: "Prices sent", icon: <LocalOfferOutlined />, color: "#CA8A04" },
    { key: "newCouriers", label: "New couriers", icon: <PersonAddAltOutlined />, color: "#0D9488" },
    { key: "messages", label: "Messages", icon: <ChatBubbleOutlineOutlined />, color: "#7C3AED" },
    { key: "saves", label: "Couriers saved", icon: <BookmarkAddedOutlined />, color: "#0E7490" },
    { key: "reviews", label: "Ratings given", icon: <StarBorderOutlined />, color: "#F59E0B" },
    { key: "cancelled", label: "Cancelled", icon: <CancelOutlined />, color: "#64748B", inverse: true },
];
const FUNNEL_COLORS = ["#2563EB", "#0891B2", "#16A34A"];

export default function CourierOverviewTab() {
    return (
        <CourierTabShell
            section="overview"
            icon={<DashboardOutlined />}
            titleKey="deliveryStats.overview.title"
            title="Courier overview"
            subtitleKey="deliveryStats.overview.subtitle"
            subtitle="Requests, prices and deliveries of the period, and the couriers available now."
        >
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
                                    title={t(`deliveryStats.kpis.${item.key}`, item.label)}
                                    value={formatNumber(kpis[item.key]?.value, locale)}
                                    change={kpis[item.key]?.change}
                                    inverse={item.inverse}
                                    icon={item.icon}
                                    color={item.color}
                                    locale={locale}
                                />
                            ))}
                            <StatCard
                                title={t("deliveryStats.kpis.available", "Delivery men available now")}
                                value={`\u2066${formatNumber(stock.availableNow, locale)} / ${formatNumber(stock.couriers, locale)}\u2069`}
                                description={t("deliveryStats.kpis.blocked", "{{count}} blocked", { count: stock.blocked || 0 })}
                                icon={<LocalShippingOutlined />}
                                color="#0891B2"
                                locale={locale}
                            />
                            <StatCard
                                title={t("deliveryStats.kpis.deliveredValue", "Value of the deliveries")}
                                value={`${formatNumber(stock.deliveredValue, locale)} ${t("deliveryApp.currency", "MAD")}`}
                                description={t("deliveryStats.kpis.deliveredValueHint", "Accepted prices of the delivered jobs")}
                                icon={<PaidOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("deliveryStats.overview.trend", "Requests, prices and deliveries")} height={320}>
                                <TrendChart
                                    data={data.trend || []}
                                    locale={locale}
                                    series={[
                                        { key: "requests", name: t("deliveryStats.kpis.requests", "Delivery requests"), color: "#2563EB" },
                                        { key: "offers", name: t("deliveryStats.kpis.offers", "Prices sent"), color: "#CA8A04" },
                                        { key: "delivered", name: t("deliveryStats.kpis.delivered", "Delivered"), color: "#16A34A" },
                                        { key: "unmet", name: t("deliveryStats.kpis.unmet", "No price accepted in time"), color: "#DC2626" },
                                    ]}
                                />
                            </ChartCard>
                            <ChartCard title={t("deliveryStats.overview.funnel", "From request to delivery")} height={null}>
                                <Stack spacing={1.5}>
                                    {(data.funnel || []).map((step, index) => (
                                        <Box key={step.name}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>{t(`deliveryStats.funnel.${step.name}`, step.name)}</Typography>
                                            <Box sx={{ height: 34, borderRadius: 2, bgcolor: "action.hover", overflow: "hidden" }}>
                                                <Box sx={{ width: `${top ? Math.max(6, (step.value / top) * 100) : 6}%`, height: "100%", bgcolor: FUNNEL_COLORS[index], color: "#fff", fontWeight: 800, display: "flex", alignItems: "center", px: 1.5 }}>
                                                    {formatNumber(step.value, locale)}
                                                </Box>
                                            </Box>
                                        </Box>
                                    ))}
                                    <RateBar label={t("deliveryStats.overview.acceptRate", "Requests with a delivery man")} value={ratios.acceptRate} color="#0891B2" locale={locale} />
                                    <RateBar label={t("deliveryStats.overview.unmetRate", "No price accepted in time")} value={ratios.unmetRate} color="#DC2626" locale={locale} />
                                    <RateBar label={t("deliveryStats.overview.noCourierRate", "No delivery man for it at all")} value={ratios.noCourierRate} color="#B91C1C" locale={locale} />
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("deliveryStats.overview.offersPerRequest", "{{value}} prices per request on average", { value: formatNumber(ratios.offersPerRequest, locale) })}
                                    </Typography>
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartCard title={t("deliveryStats.overview.status", "How requests end")} height={300}>
                            <DonutChart data={(data.status || []).map((row) => ({ name: t(`deliveryStats.statuses.${row.name}`, row.name), value: row.value }))} locale={locale} />
                        </ChartCard>
                    </>
                );
            }}
        </CourierTabShell>
    );
}
