// src/Apps/Driver/Admin/Statistics/TaxiDemandTab.jsx
// Taxi statistics › Demand by city: requests by city, cities where clients
// wait in vain, the table of cities, city to city routes, hours of the day.

import { Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import { PlaceOutlined } from "@mui/icons-material";

import { BarChartView, ChartCard, ChartGrid, DonutChart, HourlyChart, RankedList } from "../../../../Components/Analytics/AnalyticsUI";
import { formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { cityName } from "../../driverFormat";
import TaxiTabShell from "./TaxiTabShell";

export default function TaxiDemandTab() {
    return (
        <TaxiTabShell section="demand" icon={<PlaceOutlined />} titleKey="taxiStats.demand.title" title="Demand by city" subtitleKey="taxiStats.demand.subtitle" subtitle="Where clients ask for a taxi, where no taxi answers, and the routes between cities.">
            {({ data, t, locale, lang }) => {
                const byCity = data.byCity || [];
                return (
                    <>
                        <ChartGrid template="1fr 1fr">
                            <ChartCard title={t("taxiStats.byCityChart", "Requests by city")} height={340}>
                                <BarChartView
                                    layout="vertical"
                                    labelWidth={110}
                                    locale={locale}
                                    data={byCity.slice(0, 10).map((row) => ({ name: cityName(row.city, lang), completed: row.completed, unmet: row.unmet + row.noDriver, other: Math.max(0, row.requests - row.completed - row.unmet - row.noDriver) }))}
                                    bars={[
                                        { key: "completed", name: t("taxiStats.kpis.completed", "Rides completed"), color: "#16A34A", stackId: "a" },
                                        { key: "unmet", name: t("taxiStats.unmetShort", "Not answered"), color: "#DC2626", stackId: "a" },
                                        { key: "other", name: t("taxiStats.other", "Other"), color: "#CBD5E1", stackId: "a" },
                                    ]}
                                />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.unmetCities", "Where clients wait in vain")} subtitle={t("taxiStats.unmetCitiesHint", "Cities that need more taxi drivers on the app.")} height={null}>
                                <RankedList
                                    color="#DC2626"
                                    emptyMessage={t("taxiStats.noUnmet", "Every request found a taxi.")}
                                    items={(data.unmetCities || []).map((row) => ({
                                        key: row.city,
                                        primary: cityName(row.city, lang),
                                        secondary: t("taxiStats.unmetLine", "{{requests}} requests · {{drivers}} drivers ({{online}} online now)", { requests: row.requests, drivers: row.drivers, online: row.onlineNow }),
                                        value: row.unmet + row.noDriver,
                                    }))}
                                />
                            </ChartCard>
                        </ChartGrid>

                        <ChartCard title={t("taxiStats.cityTable", "Rides by city")} height={null}>
                            <TableContainer>
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>{t("taxiStats.table.city", "City")}</TableCell>
                                            <TableCell align="right">{t("taxiStats.table.requests", "Requests")}</TableCell>
                                            <TableCell align="right">{t("taxiStats.table.completed", "Completed")}</TableCell>
                                            <TableCell align="right">{t("taxiStats.table.unmet", "No taxi")}</TableCell>
                                            <TableCell align="right">{t("taxiStats.table.unmetRate", "Unmet %")}</TableCell>
                                            <TableCell align="right">{t("taxiStats.table.price", "Average price")}</TableCell>
                                            <TableCell align="right">{t("taxiStats.table.drivers", "Drivers (online)")}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {byCity.map((row) => (
                                            <TableRow key={row.city} hover>
                                                <TableCell sx={{ fontWeight: 700 }}>{cityName(row.city, lang)}</TableCell>
                                                <TableCell align="right">{formatNumber(row.requests, locale)}</TableCell>
                                                <TableCell align="right">{formatNumber(row.completed, locale)}</TableCell>
                                                <TableCell align="right" sx={{ color: row.unmet + row.noDriver ? "error.main" : undefined }}>{formatNumber(row.unmet + row.noDriver, locale)}</TableCell>
                                                <TableCell align="right">{`${row.unmetRate || 0} %`}</TableCell>
                                                <TableCell align="right">{row.averagePrice == null ? "—" : `${formatNumber(row.averagePrice, locale)} ${t("driverApp.currency", "MAD")}`}</TableCell>
                                                <TableCell align="right">{`${formatNumber(row.drivers, locale)} (${formatNumber(row.onlineNow, locale)})`}</TableCell>
                                            </TableRow>
                                        ))}
                                        {!byCity.length && (
                                            <TableRow>
                                                <TableCell colSpan={7} sx={{ color: "text.secondary", textAlign: "center", py: 3 }}>
                                                    {t("taxiStats.noData", "No taxi request in this period.")}
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </ChartCard>

                        <ChartGrid template="1fr 1fr 1fr">
                            <ChartCard title={t("taxiStats.routes", "City to city routes asked for")} height={null}>
                                <RankedList
                                    color="#9333EA"
                                    emptyMessage={t("taxiStats.noRoutes", "No city to city request.")}
                                    items={(data.routes || []).map((row) => ({
                                        key: `${row.from}-${row.to}`,
                                        primary: `${cityName(row.from, lang)} → ${cityName(row.to, lang)}`,
                                        secondary: t("taxiStats.routeLine", "{{count}} with a taxi", { count: row.accepted }),
                                        value: row.count,
                                    }))}
                                />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.hours", "When clients ask for a taxi")} height={300}>
                                <HourlyChart data={data.hours || []} name={t("taxiStats.kpis.requests", "Taxi requests")} color="#2563EB" locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.demand.kinds", "Inside the city or to another city")} height={300}>
                                <DonutChart data={(data.kinds || []).map((row) => ({ name: row.name === "intercity" ? t("taxiStats.prices.intercity", "City to city") : t("taxiStats.prices.city", "Inside the city"), value: row.value }))} locale={locale} />
                            </ChartCard>
                        </ChartGrid>
                    </>
                );
            }}
        </TaxiTabShell>
    );
}
