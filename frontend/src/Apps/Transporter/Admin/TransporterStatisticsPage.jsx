// src/Apps/Transporter/Admin/TransporterStatisticsPage.jsx
// Admin › Transporter › Statistics (/admin/transporter/statistics): an
// overview and one tab per subject, each with its own period (same layout as
// the other services). API: GET /api/transporter/admin/statistics/:section

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import { DashboardOutlined, InsightsOutlined, Inventory2Outlined, LocalShippingOutlined, PaidOutlined, SwapHorizOutlined } from "@mui/icons-material";

import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import StatisticsTabs from "../../../Components/Analytics/StatisticsTabs";
import TransporterOverviewTab from "./Statistics/TransporterOverviewTab";
import TransporterDemandTab from "./Statistics/TransporterDemandTab";
import TransporterPricesTab from "./Statistics/TransporterPricesTab";
import TransporterTransportersTab from "./Statistics/TransporterTransportersTab";
import TransporterTripsTab from "./Statistics/TransporterTripsTab";

const TABS = { overview: TransporterOverviewTab, demand: TransporterDemandTab, prices: TransporterPricesTab, transporters: TransporterTransportersTab, trips: TransporterTripsTab };

export default function TransporterStatisticsPage() {
    const { t } = useTranslation();
    const [tab, setTab] = useState("overview");
    const Tab = TABS[tab] || TransporterOverviewTab;
    const items = [
        { value: "overview", label: t("transporterStats.tabs.overview", "Overview"), icon: <DashboardOutlined /> },
        { value: "demand", label: t("transporterStats.tabs.demand", "Demand"), icon: <Inventory2Outlined /> },
        { value: "prices", label: t("transporterStats.tabs.prices", "Prices"), icon: <PaidOutlined /> },
        { value: "transporters", label: t("transporterStats.tabs.transporters", "Transporters"), icon: <LocalShippingOutlined /> },
        { value: "trips", label: t("transporterStats.tabs.trips", "Return trips"), icon: <SwapHorizOutlined /> },
    ];
    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<InsightsOutlined />}
                title={t("transporterStats.title", "Transporter statistics")}
                subtitle={t("transporterStats.subtitle", "Transport requests, prices, cities, vehicles and transporters: what clients move and what they find.")}
            />
            <StatisticsTabs value={tab} onChange={setTab} items={items} />
            <Tab key={tab} />
        </Box>
    );
}
