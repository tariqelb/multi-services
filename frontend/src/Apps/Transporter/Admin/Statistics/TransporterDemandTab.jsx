// src/Apps/Transporter/Admin/Statistics/TransporterDemandTab.jsx
// Transporter statistics › Demand: what clients move, where (cities, city to
// city routes), how much, when (hours), floors and helpers.

import { Stack, Typography } from "@mui/material";
import { Inventory2Outlined } from "@mui/icons-material";

import { BarChartView, ChartCard, ChartGrid, DonutChart, HourlyChart, RankedList, RateBar } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { cityName, loadLabel, serviceLabel } from "../../transporterFormat";
import TransporterTabShell from "./TransporterTabShell";

export default function TransporterDemandTab() {
    return (
        <TransporterTabShell
            section="demand"
            icon={<Inventory2Outlined />}
            titleKey="transporterStats.demand.title"
            title="What clients move"
            subtitleKey="transporterStats.demand.subtitle"
            subtitle="Categories, cities, routes between cities, loads and hours of the requests."
        >
            {({ data, t, locale, lang }) => {
                const loads = data.loads || {};
                return (
                    <>
                        <ChartGrid template="1fr 1fr">
                            <ChartCard title={t("transporterStats.demand.categories", "Requests by category")} height={340}>
                                <BarChartView
                                    layout="vertical"
                                    labelWidth={150}
                                    locale={locale}
                                    data={(data.categories || []).map((row) => ({ name: serviceLabel(t, row.name), value: row.value }))}
                                    bars={[{ key: "value", name: t("transporterStats.kpis.requests", "Transport requests"), color: "#0891B2" }]}
                                />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.demand.cities", "Requests by city")} subtitle={t("transporterStats.demand.citiesHint", "In red: requests without a transporter or a price accepted.")} height={null}>
                                <RankedList
                                    color="#0891B2"
                                    emptyMessage={t("transporterStats.none", "Nothing in this period.")}
                                    items={(data.byCity || []).map((row) => ({
                                        key: row.city,
                                        primary: cityName(row.city, lang),
                                        secondary: t("transporterStats.demand.cityLine", "{{accepted}} with a transporter · {{unmet}} not answered", { accepted: row.accepted, unmet: row.unmet + row.noTransporter }),
                                        value: row.requests,
                                    }))}
                                />
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="1fr 1fr 1fr">
                            <ChartCard title={t("transporterStats.demand.routes", "City to city routes")} height={null}>
                                <RankedList
                                    color="#7C3AED"
                                    emptyMessage={t("transporterStats.demand.noRoutes", "No city to city request.")}
                                    items={(data.routes || []).map((row) => ({
                                        key: `${row.from}-${row.to}`,
                                        primary: `${cityName(row.from, lang)} → ${cityName(row.to, lang)}`,
                                        secondary: t("transporterStats.demand.routeLine", "{{count}} with a transporter", { count: row.accepted }),
                                        value: row.count,
                                    }))}
                                />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.demand.sizes", "How much they move")} height={300}>
                                <DonutChart data={(data.sizes || []).map((row) => ({ name: loadLabel(t, row.name), value: row.value }))} locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.demand.loads", "The loads")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("transporterStats.demand.helpersRate", "Need helpers")} value={loads.helpersRate} color="#0891B2" locale={locale} />
                                    <RateBar label={t("transporterStats.demand.upstairsRate", "Upstairs (floor 1 or more)")} value={loads.upstairsRate} color="#7C3AED" locale={locale} />
                                    <RateBar
                                        label={t("transporterStats.demand.asap", "As soon as possible")}
                                        value={(() => {
                                            const total = (data.when || []).reduce((sum, row) => sum + row.value, 0);
                                            const now = (data.when || []).find((row) => row.name === "now")?.value || 0;
                                            return total ? Math.round((now / total) * 1000) / 10 : 0;
                                        })()}
                                        color="#F59E0B"
                                        locale={locale}
                                    />
                                    {loads.averageKg != null && (
                                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                            {t("transporterStats.demand.averageKg", "Average weight: {{value}} kg", { value: formatNumber(loads.averageKg, locale) })}
                                        </Typography>
                                    )}
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="2fr 1fr">
                            <ChartCard title={t("transporterStats.demand.hours", "When clients post")} height={280}>
                                <HourlyChart data={data.hours || []} name={t("transporterStats.kpis.requests", "Transport requests")} color="#0891B2" locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("transporterStats.demand.kinds", "Inside the city or to another city")} height={280}>
                                <DonutChart
                                    data={(data.kinds || []).map((row) => ({ name: row.name === "intercity" ? t("transporterApp.areas.intercity", "City to city") : t("transporterApp.areas.city", "Inside the city"), value: row.value }))}
                                    locale={locale}
                                />
                            </ChartCard>
                        </ChartGrid>
                    </>
                );
            }}
        </TransporterTabShell>
    );
}
