// src/Apps/DailyWorker/Admin/Statistics/WorkerStatisticsPage.jsx
//
// Admin › Daily worker › Statistics (/admin/daily-worker/statistics): the same
// layout as Vehicles › Statistics, for workers, job requests, the material
// market, saved profiles and the worker profiles of other websites. API: /api/workers/admin/statistics/*.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box } from "@mui/material";
import {
    BookmarksOutlined,
    DashboardOutlined,
    EngineeringOutlined,
    GroupsOutlined,
    HandymanOutlined,
    InsightsOutlined,
    MouseOutlined,
    OpenInNewOutlined,
    PersonSearchOutlined,
    PhoneInTalkOutlined,
    StorefrontOutlined,
    TrendingUpOutlined,
} from "@mui/icons-material";

import { pagePaddingSx } from "../../../../Components/ui/PageContainer";
import PageHeader from "../../../../Components/ui/PageHeader";
import StatisticsTabs from "../../../../Components/Analytics/StatisticsTabs";
import ActivityPanel from "../../../../Components/Analytics/ActivityPanel";
import WorkerOverviewTab from "./WorkerOverviewTab";
import WorkerDemandTab from "./WorkerDemandTab";
import WorkerMarketTab from "./WorkerMarketTab";
import WorkerEventStatsTab from "./WorkerEventStatsTab";
import WorkerSavedTab from "./WorkerSavedTab";
import useStatLabels from "./useStatLabels";

const API = "/workers/admin/statistics";

export default function WorkerStatisticsPage() {
    const { t } = useTranslation();
    const labels = useStatLabels();
    const [tab, setTab] = useState("overview");

    const tabs = [
        { value: "overview", label: t("workerStats.tabs.overview", "Overview"), icon: <DashboardOutlined /> },
        { value: "demand", label: t("workerStats.tabs.demand", "Trade demand"), icon: <TrendingUpOutlined /> },
        { value: "activity", label: t("workerStats.tabs.activity", "Publications & community"), icon: <GroupsOutlined /> },
        { value: "market", label: t("workerStats.tabs.market", "Material market"), icon: <StorefrontOutlined /> },
        { value: "views", label: t("workerStats.tabs.views", "Page views"), icon: <MouseOutlined /> },
        { value: "contacts", label: t("workerStats.tabs.contacts", "Calls & WhatsApp"), icon: <PhoneInTalkOutlined /> },
        { value: "saved", label: t("workerStats.tabs.saved", "Saved profiles"), icon: <BookmarksOutlined /> },
        { value: "external", label: t("workerStats.tabs.external", "Other websites"), icon: <OpenInNewOutlined /> },
    ];

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<InsightsOutlined />}
                title={t("workerStats.title", "Daily worker statistics")}
                subtitle={t("workerStats.subtitle", "Workers, trade demand, job requests, the material market and other websites: what clients look for and what they find.")}
            />
            <StatisticsTabs value={tab} onChange={setTab} items={tabs} />

            {tab === "overview" && <WorkerOverviewTab />}
            {tab === "demand" && <WorkerDemandTab />}
            {tab === "activity" && (
                <ActivityPanel
                    url={`${API}/activity`}
                    title={t("workerStats.activity.title", "Publications & community")}
                    subtitle={t("workerStats.activity.subtitle", "New worker profiles, material and wanted ads, job requests, portfolios and reviews.")}
                    profilePath={(id) => `/daily-worker/user/${id}`}
                    translateTransaction={labels.trade}
                    listingTypes={[
                        { key: "workers", kpi: "newWorkers", label: t("workerStats.values.workers", "Worker profiles"), icon: <EngineeringOutlined />, color: "#0D9488" },
                        { key: "materials", kpi: "newMaterials", label: t("workerStats.values.materials", "Material listings"), icon: <HandymanOutlined />, color: "#F97316" },
                        { key: "wanted", kpi: "newWanted", label: t("workerStats.values.wanted", "Wanted ads"), icon: <PersonSearchOutlined />, color: "#9333EA" },
                    ]}
                />
            )}
            {tab === "market" && <WorkerMarketTab />}
            {tab === "views" && (
                <WorkerEventStatsTab
                    url={`${API}/views`}
                    icon={<MouseOutlined />}
                    title={t("workerStats.views.title", "Page views")}
                    subtitle={t("workerStats.views.subtitle", "Worker profiles, material listings and wanted ads opened by visitors (owners and bots are not counted).")}
                    breakdown="itemTypes"
                    rateLabel={t("workerStats.views.contactRate", "Views that led to a call")}
                    typeOptions={[
                        { value: "all", label: t("workerStats.values.all", "All") },
                        { value: "worker", label: t("workerStats.values.worker", "Worker profiles"), icon: <EngineeringOutlined /> },
                        { value: "material", label: t("workerStats.values.material", "Material"), icon: <HandymanOutlined /> },
                        { value: "wanted", label: t("workerStats.values.wantedAd", "Wanted ads"), icon: <PersonSearchOutlined /> },
                    ]}
                />
            )}
            {tab === "contacts" && (
                <WorkerEventStatsTab
                    url={`${API}/contacts`}
                    icon={<PhoneInTalkOutlined />}
                    color="#16A34A"
                    title={t("workerStats.contacts.title", "Calls & WhatsApp")}
                    subtitle={t("workerStats.contacts.subtitle", "Call and WhatsApp buttons pressed on worker profiles, material and wanted ads.")}
                    breakdown="channels"
                    rateLabel={t("workerStats.contacts.rate", "Calls per view")}
                />
            )}
            {tab === "saved" && <WorkerSavedTab />}
            {tab === "external" && (
                <WorkerEventStatsTab
                    url={`${API}/external-clicks`}
                    icon={<OpenInNewOutlined />}
                    color="#EA580C"
                    title={t("workerStats.external.title", "Other websites")}
                    subtitle={t("workerStats.external.subtitle", "Worker profiles of other websites (Mo9ef, Khadamat Services, 7rafti...) opened from the application.")}
                    breakdown="sources"
                />
            )}
        </Box>
    );
}
