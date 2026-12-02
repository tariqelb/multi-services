// src/Apps/Driver/Admin/Statistics/TaxiPricesTab.jsx
// Taxi statistics › Prices: accepted prices inside the city, city to city and
// for parcels, average price by city, and how prices compete.

import { Box, Stack, Typography } from "@mui/material";
import { CompareArrowsOutlined, LocalOfferOutlined, PaidOutlined } from "@mui/icons-material";

import { BarChartView, ChartCard, KpiGrid, StatCard } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { cityName } from "../../driverFormat";
import TaxiTabShell from "./TaxiTabShell";

function PriceCard({ title, price = {}, locale, t }) {
    const value = (amount) => (amount == null ? "—" : `${formatNumber(amount, locale)} ${t("driverApp.currency", "MAD")}`);
    return (
        <Box sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{title}</Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900 }}>{value(price.average)}</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("taxiStats.prices.average", "average accepted price · {{count}} rides", { count: price.rides || 0 })}</Typography>
            <Stack direction="row" spacing={2} sx={{ mt: 1.5 }}>
                <Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("taxiStats.prices.min", "Lowest")}</Typography>
                    <Typography sx={{ fontWeight: 700 }}>{value(price.min)}</Typography>
                </Box>
                <Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("taxiStats.prices.max", "Highest")}</Typography>
                    <Typography sx={{ fontWeight: 700 }}>{value(price.max)}</Typography>
                </Box>
                {price.perKm !== undefined && (
                    <Box>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("taxiStats.prices.perKm", "Per km")}</Typography>
                        <Typography sx={{ fontWeight: 700 }}>{price.perKm == null ? "—" : formatNumber(price.perKm, locale)}</Typography>
                    </Box>
                )}
            </Stack>
        </Box>
    );
}

export default function TaxiPricesTab() {
    return (
        <TaxiTabShell section="prices" icon={<PaidOutlined />} titleKey="taxiStats.prices.title" title="Accepted prices" subtitleKey="taxiStats.prices.subtitle" subtitle="The prices clients accepted: inside the city, city to city and parcels, by city.">
            {({ data, t, locale, lang }) => {
                const prices = data.prices || {};
                const competition = data.competition || {};
                const money = (value) => (value == null ? "—" : `${formatNumber(value, locale)} ${t("driverApp.currency", "MAD")}`);
                return (
                    <>
                        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
                            <PriceCard title={t("taxiStats.prices.city", "Inside the city")} price={prices.city} locale={locale} t={t} />
                            <PriceCard title={t("taxiStats.prices.intercity", "City to city")} price={prices.intercity} locale={locale} t={t} />
                            <PriceCard title={t("taxiStats.prices.parcel", "Parcels")} price={{ ...prices.parcel, perKm: undefined }} locale={locale} t={t} />
                        </Box>
                        <KpiGrid columns={3}>
                            <StatCard
                                title={t("taxiStats.prices.compared", "Requests with several prices")}
                                value={formatNumber(competition.requests, locale)}
                                icon={<CompareArrowsOutlined />}
                                color="#2563EB"
                                locale={locale}
                            />
                            <StatCard
                                title={t("taxiStats.prices.spread", "Gap between the prices")}
                                value={money(competition.averageSpread)}
                                description={t("taxiStats.prices.spreadHint", "highest minus lowest price, on average")}
                                icon={<LocalOfferOutlined />}
                                color="#CA8A04"
                                locale={locale}
                            />
                            <StatCard
                                title={t("taxiStats.prices.offersWhenCompared", "Prices per compared request")}
                                value={competition.offersPerRequest == null ? "—" : formatNumber(competition.offersPerRequest, locale)}
                                icon={<CompareArrowsOutlined />}
                                color="#16A34A"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartCard title={t("taxiStats.prices.byCity", "Average price by city")} height={360}>
                            <BarChartView
                                layout="vertical"
                                labelWidth={110}
                                locale={locale}
                                data={(data.priceByCity || []).map((row) => ({ name: cityName(row.city, lang), cityPrice: row.cityPrice || 0, intercityPrice: row.intercityPrice || 0 }))}
                                bars={[
                                    { key: "cityPrice", name: t("taxiStats.prices.city", "Inside the city"), color: "#2563EB" },
                                    { key: "intercityPrice", name: t("taxiStats.prices.intercity", "City to city"), color: "#9333EA" },
                                ]}
                            />
                        </ChartCard>
                    </>
                );
            }}
        </TaxiTabShell>
    );
}
