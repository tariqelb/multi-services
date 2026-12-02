// src/Apps/Driver/Admin/TaxiServicesStats.jsx
//
// Admin › Taxi Driver › Statistics: parcels carried by taxis, rides booked
// for later (confirmed by the driver?), the chat between clients and
// drivers, and the favourite drivers. Data: the same /driver/admin/statistics.

import { Stack, Typography } from "@mui/material";
import {
    BookmarkAddedOutlined,
    ChatBubbleOutlineOutlined,
    EventAvailableOutlined,
    FavoriteBorderOutlined,
    Inventory2Outlined,
    LocalShippingOutlined,
    PeopleAltOutlined,
    ScheduleOutlined,
    VerifiedOutlined,
} from "@mui/icons-material";

import { ChartCard, ChartGrid, DonutChart, HourlyChart, KpiGrid, RankedList, RateBar, SectionHeader, StatCard, TrendChart } from "../../../Components/Analytics/AnalyticsUI";
import { formatDecimal, formatNumber } from "../../../Components/Analytics/analyticsUtils";
import { cityName } from "../driverFormat";

const PARCEL = "#7C3AED";
const BOOKED = "#0891B2";

export default function TaxiServicesStats({ data, locale, lang, t }) {
    const kpis = data?.kpis || {};
    const parcels = data?.parcels || {};
    const scheduled = data?.scheduled || {};
    const chat = data?.chat || {};
    const favorites = data?.favorites || {};
    const money = (value) => (value == null ? "—" : `${formatNumber(value, locale)} ${t("driverApp.currency", "MAD")}`);

    return (
        <Stack spacing={3}>
            {/* Parcels */}
            <SectionHeader icon={<Inventory2Outlined />} title={t("taxiStats.parcels.title", "Parcels by taxi")} subtitle={t("taxiStats.parcels.subtitle", "Clients who send a parcel with a taxi going that way, in the city or to another city.")} />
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
                <StatCard title={t("taxiStats.parcels.averagePrice", "Average price")} value={money(parcels.averagePrice)} icon={<BookmarkAddedOutlined />} color="#CA8A04" locale={locale} />
                <StatCard
                    title={t("taxiStats.parcels.intercity", "To another city")}
                    value={formatNumber(parcels.intercity, locale)}
                    description={t("taxiStats.parcels.fragileLine", "{{count}} fragile", { count: parcels.fragile || 0 })}
                    icon={<LocalShippingOutlined />}
                    color="#9333EA"
                    locale={locale}
                />
            </KpiGrid>
            <ChartGrid template="7fr 5fr">
                <ChartCard title={t("taxiStats.parcels.trend", "Parcel requests over time")} height={280}>
                    <TrendChart data={parcels.trend || []} locale={locale} series={[{ key: "parcels", name: t("taxiStats.kpis.parcels", "Parcel requests"), color: PARCEL }]} />
                </ChartCard>
                <ChartCard title={t("taxiStats.parcels.sizes", "Parcel sizes")} height={null}>
                    <Stack spacing={1.5}>
                        <RateBar label={t("taxiStats.parcels.acceptRate", "Parcels with a driver")} value={parcels.acceptRate} color="#16A34A" locale={locale} />
                        <Stack sx={{ height: 200 }}>
                            <DonutChart data={(parcels.sizes || []).map((row) => ({ name: t(`driverApp.parcel.sizeShort.${row.name}`, row.name), value: row.value }))} locale={locale} />
                        </Stack>
                    </Stack>
                </ChartCard>
            </ChartGrid>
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

            {/* Booked rides */}
            <SectionHeader icon={<ScheduleOutlined />} title={t("taxiStats.scheduled.title", "Rides booked for later")} subtitle={t("taxiStats.scheduled.subtitle", "Airport, station, early morning: rides booked ahead, confirmed by the driver.")} />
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
                <StatCard title={t("taxiStats.scheduled.completed", "Booked rides completed")} value={formatNumber(scheduled.completed, locale)} icon={<EventAvailableOutlined />} color="#0D9488" locale={locale} />
                <StatCard
                    title={t("taxiStats.scheduled.lead", "Booked ahead")}
                    value={scheduled.leadHours == null ? "—" : t("taxiStats.scheduled.hours", "{{value}} h", { value: formatDecimal(scheduled.leadHours, locale) })}
                    description={t("taxiStats.scheduled.driverCancelled", "{{count}} cancelled by the driver", { count: scheduled.driverCancelled || 0 })}
                    icon={<ScheduleOutlined />}
                    color="#64748B"
                    locale={locale}
                />
            </KpiGrid>
            <ChartGrid template="1fr 1fr">
                <ChartCard title={t("taxiStats.scheduled.hoursChart", "Booked for which hour")} height={280}>
                    <HourlyChart data={scheduled.hours || []} name={t("taxiStats.kpis.scheduled", "Booked rides")} color={BOOKED} locale={locale} />
                </ChartCard>
                <ChartCard title={t("taxiStats.scheduled.rates", "Bookings")} height={null}>
                    <Stack spacing={1.5}>
                        <RateBar label={t("taxiStats.scheduled.acceptRate", "Bookings with a driver")} value={scheduled.acceptRate} color="#16A34A" locale={locale} />
                        <RateBar label={t("taxiStats.scheduled.confirmRate", "Confirmed by the driver")} value={scheduled.confirmRate} color={BOOKED} locale={locale} />
                        <Stack sx={{ height: 170 }}>
                            <TrendChart data={scheduled.trend || []} locale={locale} series={[{ key: "scheduled", name: t("taxiStats.kpis.scheduled", "Booked rides"), color: BOOKED }]} />
                        </Stack>
                    </Stack>
                </ChartCard>
            </ChartGrid>

            {/* Chat + favourites */}
            <SectionHeader icon={<ChatBubbleOutlineOutlined />} title={t("taxiStats.chat.title", "Messages and favourite drivers")} subtitle={t("taxiStats.chat.subtitle", "Clients and drivers who talk before the ride, and the drivers clients keep.")} />
            <KpiGrid columns={4}>
                <StatCard title={t("taxiStats.kpis.messages", "Messages")} value={formatNumber(kpis.messages?.value, locale)} change={kpis.messages?.change} icon={<ChatBubbleOutlineOutlined />} color="#2563EB" locale={locale} />
                <StatCard
                    title={t("taxiStats.chat.conversations", "Conversations")}
                    value={formatNumber(chat.conversations, locale)}
                    description={t("taxiStats.chat.perConversation", "{{value}} messages each", { value: formatDecimal(chat.messagesPerConversation, locale) })}
                    icon={<PeopleAltOutlined />}
                    color="#9333EA"
                    locale={locale}
                />
                <StatCard title={t("taxiStats.kpis.favorites", "Drivers added to favourites")} value={formatNumber(kpis.favorites?.value, locale)} change={kpis.favorites?.change} icon={<FavoriteBorderOutlined />} color="#E11D48" locale={locale} />
                <StatCard
                    title={t("taxiStats.favorites.savers", "Clients with favourites")}
                    value={formatNumber(favorites.savers, locale)}
                    description={t("taxiStats.favorites.total", "{{count}} favourites in total", { count: favorites.totalNow || 0 })}
                    icon={<PeopleAltOutlined />}
                    color="#F59E0B"
                    locale={locale}
                />
            </KpiGrid>
            <ChartGrid template="5fr 7fr">
                <ChartCard title={t("taxiStats.chat.effect", "Does talking help?")} height={null}>
                    <Stack spacing={1.5}>
                        <RateBar label={t("taxiStats.chat.acceptRate", "Requests with messages that found a driver")} value={chat.chatAcceptRate} color="#16A34A" locale={locale} />
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("taxiStats.chat.requestsLine", "{{count}} requests had messages, {{accepted}} found a driver.", { count: chat.requests || 0, accepted: chat.acceptedAfterChat || 0 })}
                        </Typography>
                    </Stack>
                </ChartCard>
                <ChartCard title={t("taxiStats.favorites.most", "Most favourite drivers")} height={null}>
                    <RankedList
                        color="#E11D48"
                        emptyMessage={t("taxiStats.favorites.none", "No driver added to favourites in this period.")}
                        items={(favorites.mostFavorited || []).map((row) => ({
                            key: row.id,
                            primary: row.name || "—",
                            secondary: [cityName(row.city, lang), row.taxiNumber ? `N° ${row.taxiNumber}` : "", row.active ? "" : t("taxiStats.favorites.hidden", "Profile hidden")].filter(Boolean).join(" · "),
                            value: row.saves,
                            onClick: row.link ? () => window.open(row.link, "_blank", "noopener") : undefined,
                        }))}
                    />
                </ChartCard>
            </ChartGrid>
        </Stack>
    );
}
