// src/Apps/Driver/Admin/TaxiStatisticsPage.jsx
//
// Admin › Taxi Driver › Statistics (/admin/driver/statistics): the same
// layout as Property, Vehicles and Daily worker statistics — an overview and
// one tab per subject, each with its own period.
// API: GET /api/driver/admin/statistics/:section?range=

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import {
    ChatBubbleOutlineOutlined,
    DashboardOutlined,
    Inventory2Outlined,
    InsightsOutlined,
    LocalTaxiOutlined,
    PaidOutlined,
    PlaceOutlined,
    ScheduleOutlined,
} from "@mui/icons-material";

import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import StatisticsTabs from "../../../Components/Analytics/StatisticsTabs";
import TaxiOverviewTab from "./Statistics/TaxiOverviewTab";
import TaxiDemandTab from "./Statistics/TaxiDemandTab";
import TaxiPricesTab from "./Statistics/TaxiPricesTab";
import TaxiParcelsTab from "./Statistics/TaxiParcelsTab";
import TaxiScheduledTab from "./Statistics/TaxiScheduledTab";
import TaxiCommunityTab from "./Statistics/TaxiCommunityTab";
import TaxiDriversTab from "./Statistics/TaxiDriversTab";

const TABS = {
    overview: TaxiOverviewTab,
    demand: TaxiDemandTab,
    prices: TaxiPricesTab,
    parcels: TaxiParcelsTab,
    scheduled: TaxiScheduledTab,
    community: TaxiCommunityTab,
    drivers: TaxiDriversTab,
};

export default function TaxiStatisticsPage() {
    const { t } = useTranslation();
    const [tab, setTab] = useState("overview");
    const Tab = TABS[tab] || TaxiOverviewTab;

    const items = [
        { value: "overview", label: t("taxiStats.tabs.overview", "Overview"), icon: <DashboardOutlined /> },
        { value: "demand", label: t("taxiStats.tabs.demand", "Demand by city"), icon: <PlaceOutlined /> },
        { value: "prices", label: t("taxiStats.tabs.prices", "Prices"), icon: <PaidOutlined /> },
        { value: "parcels", label: t("taxiStats.tabs.parcels", "Parcels"), icon: <Inventory2Outlined /> },
        { value: "scheduled", label: t("taxiStats.tabs.scheduled", "Booked rides"), icon: <ScheduleOutlined /> },
        { value: "community", label: t("taxiStats.tabs.community", "Messages & favourites"), icon: <ChatBubbleOutlineOutlined /> },
        { value: "drivers", label: t("taxiStats.tabs.drivers", "Drivers"), icon: <LocalTaxiOutlined /> },
    ];

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<InsightsOutlined />}
                title={t("taxiStats.title", "Taxi statistics")}
                subtitle={t("taxiStats.subtitle2", "Taxi requests, parcels, bookings, prices, cities and drivers: what clients ask for and what they find.")}
            />
            <StatisticsTabs value={tab} onChange={setTab} items={items} />
            <Tab key={tab} />
        </Box>
    );
}
