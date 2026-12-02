// src/Apps/Driver/Admin/Statistics/TaxiCommunityTab.jsx
// Taxi statistics › Messages & favourites: the chat between clients and
// drivers, ratings given, and the favourite drivers.

import { Stack, Typography } from "@mui/material";
import { ChatBubbleOutlineOutlined, FavoriteBorderOutlined, PeopleAltOutlined, StarBorderOutlined } from "@mui/icons-material";

import { ChartCard, ChartGrid, KpiGrid, RankedList, RateBar, StatCard, TrendChart } from "../../../../Components/Analytics/AnalyticsUI";
import { formatDecimal, formatNumber } from "../../../../Components/Analytics/analyticsUtils";
import { cityName } from "../../driverFormat";
import TaxiTabShell from "./TaxiTabShell";

export default function TaxiCommunityTab() {
    return (
        <TaxiTabShell section="community" icon={<ChatBubbleOutlineOutlined />} titleKey="taxiStats.chat.title" title="Messages and favourite drivers" subtitleKey="taxiStats.chat.subtitle" subtitle="Clients and drivers who talk before the ride, and the drivers clients keep.">
            {({ data, t, locale, lang }) => {
                const kpis = data.kpis || {};
                const chat = data.chat || {};
                const favorites = data.favorites || {};
                const ratings = data.ratings || {};
                const stars = (rating) => (rating?.average == null ? "—" : `${formatDecimal(rating.average, locale)} ★`);
                return (
                    <>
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
                                title={t("taxiStats.community.reviews", "Ratings given")}
                                value={formatNumber(kpis.reviews?.value, locale)}
                                change={kpis.reviews?.change}
                                description={t("taxiStats.community.ratingLine", "Drivers {{drivers}} · clients {{clients}}", { drivers: stars(ratings.drivers), clients: stars(ratings.clients) })}
                                icon={<StarBorderOutlined />}
                                color="#F59E0B"
                                locale={locale}
                            />
                        </KpiGrid>
                        <ChartGrid template="7fr 5fr">
                            <ChartCard title={t("taxiStats.chat.trend", "Messages over time")} height={300}>
                                <TrendChart data={chat.trend || []} locale={locale} series={[{ key: "messages", name: t("taxiStats.kpis.messages", "Messages"), color: "#2563EB" }]} />
                            </ChartCard>
                            <ChartCard title={t("taxiStats.chat.effect", "Does talking help?")} height={null}>
                                <Stack spacing={1.5}>
                                    <RateBar label={t("taxiStats.chat.acceptRate", "Requests with messages that found a driver")} value={chat.chatAcceptRate} color="#16A34A" locale={locale} />
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("taxiStats.chat.requestsLine", "{{count}} requests had messages, {{accepted}} found a driver.", { count: chat.requests || 0, accepted: chat.acceptedAfterChat || 0 })}
                                    </Typography>
                                </Stack>
                            </ChartCard>
                        </ChartGrid>
                        <ChartGrid template="5fr 7fr">
                            <ChartCard title={t("taxiStats.favorites.title", "Favourite drivers")} height={null}>
                                <Stack spacing={1}>
                                    <Typography sx={{ fontSize: 28, fontWeight: 900 }}>{formatNumber(favorites.totalNow, locale)}</Typography>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("taxiStats.favorites.summary", "favourites in total · {{savers}} clients added {{drivers}} drivers in this period", { savers: favorites.savers || 0, drivers: favorites.driversKept || 0 })}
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
                    </>
                );
            }}
        </TaxiTabShell>
    );
}
