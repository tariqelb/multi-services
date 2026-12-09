// src/Apps/Delivery/Admin/CourierStatisticsPage.jsx
// Admin › Courier › Statistics (/admin/delivery-man/statistics): an
// overview and one tab per subject, each with its own period (same layout as
// the other services). API: GET /api/delivery-man/admin/statistics/:section

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import { DashboardOutlined, InsightsOutlined, Inventory2Outlined, LocalShippingOutlined, PaidOutlined } from "@mui/icons-material";

import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import StatisticsTabs from "../../../Components/Analytics/StatisticsTabs";
import CourierOverviewTab from "./Statistics/CourierOverviewTab";
import CourierDemandTab from "./Statistics/CourierDemandTab";
import CourierPricesTab from "./Statistics/CourierPricesTab";
import CourierCouriersTab from "./Statistics/CourierCouriersTab";

const TABS = { overview: CourierOverviewTab, demand: CourierDemandTab, prices: CourierPricesTab, couriers: CourierCouriersTab };

export default function CourierStatisticsPage() {
    const { t } = useTranslation();
    const [tab, setTab] = useState("overview");
    const Tab = TABS[tab] || CourierOverviewTab;
    const items = [
        { value: "overview", label: t("deliveryStats.tabs.overview", "Overview"), icon: <DashboardOutlined /> },
        { value: "demand", label: t("deliveryStats.tabs.demand", "Demand"), icon: <Inventory2Outlined /> },
        { value: "prices", label: t("deliveryStats.tabs.prices", "Prices"), icon: <PaidOutlined /> },
        { value: "couriers", label: t("deliveryStats.tabs.couriers", "Delivery men"), icon: <LocalShippingOutlined /> },
    ];
    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<InsightsOutlined />}
                title={t("deliveryStats.title", "Delivery man statistics")}
                subtitle={t("deliveryStats.subtitle", "Delivery requests, prices, cities, vehicles and delivery men: what clients move and what they find.")}
            />
            <StatisticsTabs value={tab} onChange={setTab} items={items} />
            <Tab key={tab} />
        </Box>
    );
}
