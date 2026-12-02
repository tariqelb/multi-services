// src/Apps/Driver/Admin/Statistics/TaxiScheduledTab.jsx
// Taxi statistics › Booked rides: rides booked for later, confirmed ahead by the driver.

import { Stack } from "@mui/material";
import { EventAvailableOutlined, ScheduleOutlined, TaskAltOutlined, VerifiedOutlined } from "@mui/icons-material";

import { ChartCard, ChartGrid, HourlyChart, KpiGrid, RankedList, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatDecimal, formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { cityName } from "../../driverFormat";
import TaxiTabShell from "./TaxiTabShell";

const BOOKED = "#0891B2";

export default function TaxiScheduledTab() {
    return (
        <TaxiTabShell section="scheduled" icon={<ScheduleOutlined />} titleKey="taxiStats.scheduled.title" title="Rides booked for later" subtitleKey="taxiStats.scheduled.subtitle" subtitle="Airport, station, early morning: rides booked ahead, confirmed by the driver.">
            {({ data, t, locale, lang }) => {
                const kpis = data.kpis || {};
                const scheduled = data.scheduled || {};
                return (
                    <>
                        <KpiGrid columns={4}>
                            <StatCard title={t("taxiStats.kpis.scheduled", "Booked rides")} value={formatNumber(kpis.scheduled?.value, locale)} change={kpis.scheduled?.change} icon={<EventAvailableOutlined />} color={BOOKED} locale={locale} />
                            <StatCard
                                title={t("taxiStats.scheduled.confirmed", "Confirmed by the driver")}
                                value={formatNumber(scheduled.confirmed, locale)}
                                description={t("taxiStats.scheduled.confirmedLine", "of {{count}} with a driver", { count: scheduled.accepted || 0 })}
                                icon={<VerifiedOutlined />}
                                color="#16A34A"
                                locale={locale}
                            />
                            <StatCard title={t("taxiStats.scheduled.completed", "Booked rides completed")} value={formatNumber(scheduled.completed, locale)} icon={<TaskAltOutlined />} color="#0D9488" locale={locale} />
                            <StatCard
                                title={t("taxiStats.scheduled.lead", "Booked ahead")}
                                value={scheduled.leadHours == null ? "—" : t("taxiStats.scheduled.hours", "{{value}} h", { value: formatDecimal(scheduled.leadHours, locale) })}
                                description={t("taxiStats.scheduled.driverCancelled", "{{count}} cancelled by the driver", { count: scheduled.driverCancelled || 0 })}
                                icon={<ScheduleOutlined />}
                                color="#64748B"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("taxiStats.scheduled.trend", "Bookings over time")} height={300}>
                                <TrendChart data={scheduled.trend || []} locale={locale} series={[{ key: "scheduled", name: t("taxiStats.kpis.scheduled", "Booked rides"), color: BOOKED }]} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.scheduled.rates", "Bookings")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("taxiStats.scheduled.acceptRate", "Bookings with a driver")} value={scheduled.acceptRate} color="#16A34A" locale={locale} />
                                    <RateBar label={t("taxiStats.scheduled.confirmRate", "Confirmed by the driver")} value={scheduled.confirmRate} color={BOOKED} locale={locale} />
                                    <RateBar
                                        label={t("taxiStats.scheduled.unmetRate", "No driver for the booking")}
                                        value={scheduled.requests ? Math.round((scheduled.unmet / scheduled.requests) * 1000) / 10 : 0}
                                        color="#DC2626"
                                        locale={locale}
                                    />
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="1fr 1fr">
                            <ChartCard title={t("taxiStats.scheduled.hoursChart", "Booked for which hour")} height={300}>
                                <HourlyChart data={scheduled.hours || []} name={t("taxiStats.kpis.scheduled", "Booked rides")} color={BOOKED} locale={locale} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.scheduled.places", "Where booked rides go")} height={null}>
                                <RankedList
                                    color={BOOKED}
                                    emptyMessage={t("taxiStats.scheduled.none", "No booking in this period.")}
                                    items={(scheduled.places || []).map((row, index) => ({
                                        key: `${row.city}-${row.address}-${index}`,
                                        primary: row.address || cityName(row.city, lang),
                                        secondary: row.address ? cityName(row.city, lang) : "",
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
