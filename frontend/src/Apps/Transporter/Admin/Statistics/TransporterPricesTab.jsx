// src/Apps/Transporter/Admin/Statistics/TransporterPricesTab.jsx
// Transporter statistics › Prices: accepted prices inside the city and city
// to city, by category, the gap between the prices sent, budget vs price.

import { Box, Stack, Typography } from "@mui/material";
import { CompareArrowsOutlined, LocalOfferOutlined, PaidOutlined, SavingsOutlined } from "@mui/icons-material";

import { BarChartView, ChartCard, KpiGrid, StatCard } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { serviceLabel } from "../../transporterFormat";
import TransporterTabShell from "./TransporterTabShell";

function PriceCard({ title, price = {}, locale, t }) {
    const value = (amount) => (amount == null ? "—" : `${formatNumber(amount, locale)} ${t("transporterApp.currency", "MAD")}`);
    return (
        <Box sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{title}</Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900 }}>{value(price.average)}</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("transporterStats.prices.average", "average accepted price · {{count}} jobs", { count: price.jobs || 0 })}</Typography>
            <Stack direction="row" spacing={2} sx={{ mt: 1.5 }}>
                <Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("transporterStats.prices.min", "Lowest")}</Typography>
                    <Typography sx={{ fontWeight: 700 }}>{value(price.min)}</Typography>
                </Box>
                <Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("transporterStats.prices.max", "Highest")}</Typography>
                    <Typography sx={{ fontWeight: 700 }}>{value(price.max)}</Typography>
                </Box>
            </Stack>
        </Box>
    );
}

export default function TransporterPricesTab() {
    return (
        <TransporterTabShell
            section="prices"
            icon={<PaidOutlined />}
            titleKey="transporterStats.prices.title"
            title="Prices"
            subtitleKey="transporterStats.prices.subtitle"
            subtitle="The prices clients accepted, by kind and category, and how prices compete."
        >
            {({ data, t, locale }) => {
                const prices = data.prices || {};
                const competition = data.competition || {};
                const budget = data.budget || {};
                const money = (value) => (value == null ? "—" : `${formatNumber(value, locale)} ${t("transporterApp.currency", "MAD")}`);
                return (
                    <>
                        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
                            <PriceCard title={t("transporterApp.areas.city", "Inside the city")} price={prices.city} locale={locale} t={t} />
                            <PriceCard title={t("transporterApp.areas.intercity", "City to city")} price={prices.intercity} locale={locale} t={t} />
                        </Box>
                        <KpiGrid columns={4}>
                            <StatCard title={t("transporterStats.prices.compared", "Requests with several prices")} value={formatNumber(competition.requests, locale)} icon={<CompareArrowsOutlined />} color="#2563EB" locale={locale} />
                            <StatCard
                                title={t("transporterStats.prices.spread", "Gap between the prices")}
                                value={money(competition.averageSpread)}
                                description={t("transporterStats.prices.spreadHint", "highest minus lowest price, on average")}
                                icon={<LocalOfferOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                            <StatCard title={t("transporterStats.prices.budget", "Average budget given")} value={money(budget.averageBudget)} description={t("transporterStats.prices.budgetJobs", "{{count}} jobs with a budget", { count: budget.jobs || 0 })} icon={<SavingsOutlined />} color="#0891B2" locale={locale} />
                            <StatCard title={t("transporterStats.prices.acceptedWithBudget", "Accepted price (with a budget)")} value={money(budget.averagePrice)} icon={<PaidOutlined />} color="#16A34A" locale={locale} />
                        </KpiGrid>
                        <ChartCard title={t("transporterStats.prices.byCategory", "Average accepted price by category")} height={360}>
                            <BarChartView
                                layout="vertical"
                                labelWidth={150}
                                locale={locale}
                                data={(data.byCategory || []).map((row) => ({ name: serviceLabel(t, row.name), average: row.average }))}
                                bars={[{ key: "average", name: t("transporterStats.prices.averageShort", "Average price"), color: "#0E7490" }]}
                            />
                        </ChartCard>
                    </>
                );
            }}
        </TransporterTabShell>
    );
}
