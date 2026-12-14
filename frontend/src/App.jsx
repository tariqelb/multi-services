// /home/tariq/multi-services/app/frontend/src/App.jsx
import {
    createBrowserRouter,
    RouterProvider,
    Navigate,
    redirect,
    useLoaderData,
    Outlet,
    useLocation,
} from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";

import { Box } from "@mui/material";

import { rememberAfterLogin } from "./Components/LoginAndSignUp/afterLogin";
import ShareRedirect from "./Components/Share/ShareRedirect";
import axiosInstance from "./api/axiosInstance";

import Login from "./Components/LoginAndSignUp/Login";
import NotFound from "./pages/NotFound";


import MainSideBar from "./Components/Home/MainSideBar";

import VehiclesDescription from "./Apps/vehicles/Components/Descriprion/Description";
import VehiclesPage from "./Apps/vehicles/VehicleList/VehiclesPage";
import VehicleDetailsPage from "./Apps/vehicles/VehicleDetails/VehicleDetailsPage";
import PublishVehiclePage from "./Apps/vehicles/VehicleForm/PublishVehiclePage";
import PublishMotoPage from "./Apps/vehicles/VehicleForm/PublishMotoPage";
import VehiclesMapPage from "./Apps/vehicles/VehicleMap/VehiclesMapPage";
import EditVehiclePage from "./Apps/vehicles/VehicleForm/EditVehiclePage";
import MyVehiclesPage from "./Apps/vehicles/MyVehicles/MyVehiclesPage";
import VehicleAlertsPage from "./Apps/vehicles/VehicleAlerts/VehicleAlertsPage";
import MyVehicleProfile from "./Apps/vehicles/Profile/MyVehicleProfile";
import VehiclePublicProfile from "./Apps/vehicles/Profile/VehiclePublicProfile";
import PortfolioReview from "./Components/Admin/PortfolioReview";
import ReviewsModerationPage from "./Components/Admin/ReviewsModerationPage";
import VehicleStatisticsPage from "./Apps/vehicles/Admin/Statistics/VehicleStatisticsPage";
// Daily worker service
import WorkersPage from "./Apps/DailyWorker/List/WorkersPage";
import WorkerSearchPage from "./Apps/DailyWorker/Search/WorkerSearchPage";
import WorkersMapPage from "./Apps/DailyWorker/WorkerMap/WorkersMapPage";
import WorkerDetailsPage from "./Apps/DailyWorker/Details/WorkerDetailsPage";
import WorkerByUserRedirect from "./Apps/DailyWorker/Details/WorkerByUserRedirect";
import WorkerProfileForm from "./Apps/DailyWorker/Form/WorkerProfileForm";
import MyWorkerProfile from "./Apps/DailyWorker/MyProfile/MyWorkerProfile";
import WorkerPublicationsReview from "./Apps/DailyWorker/Admin/WorkerPublicationsReview";
import JobRequestsReview from "./Apps/DailyWorker/Admin/JobRequestsReview";
import MaterialsReview from "./Apps/DailyWorker/Admin/MaterialsReview";
import WantedReview from "./Apps/DailyWorker/Admin/WantedReview";
import WantedPage from "./Apps/DailyWorker/Materials/WantedPage";
import WantedForm from "./Apps/DailyWorker/Materials/WantedForm";
import WantedDetails from "./Apps/DailyWorker/Materials/WantedDetails";
import MyWorkerPublications from "./Apps/DailyWorker/MyProfile/MyWorkerPublications";
import WorkerExternalProfilesPage from "./Apps/DailyWorker/ExternalProfiles/WorkerExternalProfilesPage";
import WorkerExternalProfileSources from "./Apps/DailyWorker/ExternalProfiles/WorkerExternalProfileSources";
import WorkerStatisticsPage from "./Apps/DailyWorker/Admin/Statistics/WorkerStatisticsPage";
import MaterialsPage from "./Apps/DailyWorker/Materials/MaterialsPage";
import MaterialForm from "./Apps/DailyWorker/Materials/MaterialForm";
import MaterialDetails from "./Apps/DailyWorker/Materials/MaterialDetails";
import MyMaterials from "./Apps/DailyWorker/Materials/MyMaterials";
import JobRequestForm from "./Apps/DailyWorker/Jobs/JobRequestForm";
import MyJobRequests from "./Apps/DailyWorker/Jobs/MyJobRequests";
import JobsForMe from "./Apps/DailyWorker/Jobs/JobsForMe";
import JobRequestDetails from "./Apps/DailyWorker/Jobs/JobRequestDetails";
import VehicleReviewsPage from "./Apps/vehicles/Reviews/VehicleReviewsPage";
import SavedVehiclesPage from "./Apps/vehicles/Saved/SavedVehiclesPage";
import SparePartsPage from "./Apps/vehicles/SpareParts/SparePartsPage";
import VehicleSearchPage from "./Apps/vehicles/Search/VehicleSearchPage";
import VehiclePublicationsReview from "./Apps/vehicles/Admin/VehiclePublicationsReview";
import PropertyRequestFormPage from "./Apps/Property/Requests/PropertyRequestFormPage";
import PropertyRequestBoardPage from "./Apps/Property/Requests/PropertyRequestBoardPage";
import PropertyRequestDetailsPage from "./Apps/Property/Requests/PropertyRequestDetailsPage";
import AdminPropertyRequestsPage from "./Apps/Property/Requests/AdminPropertyRequestsPage";
import VehicleRequestFormPage from "./Apps/vehicles/Requests/VehicleRequestFormPage";
import VehicleRequestBoardPage from "./Apps/vehicles/Requests/VehicleRequestBoardPage";
import VehicleRequestDetailsPage from "./Apps/vehicles/Requests/VehicleRequestDetailsPage";
import AdminVehicleRequestsPage from "./Apps/vehicles/Requests/AdminVehicleRequestsPage";
import VehicleExternalListingsPage from "./Apps/vehicles/externalListings/VehicleExternalListingsPage";
import VehicleExternalListingSources from "./Apps/vehicles/externalListings/VehicleExternalListingSources";
import SparePartForm, { EditSparePartPage } from "./Apps/vehicles/SpareParts/SparePartForm";
import SparePartDetailsPage from "./Apps/vehicles/SpareParts/SparePartDetailsPage";
import DailyWorkerDescription from "./Apps/DailyWorker/Components/Descriprion/Description";
import DriverDescription from "./Apps/Driver/Components/Descriprion/Description";
import TransportersPage from "./Apps/Transporter/List/TransportersPage";
import TransporterDetailsPage from "./Apps/Transporter/Profile/TransporterDetailsPage";
import TransporterProfileForm from "./Apps/Transporter/Profile/TransporterProfileForm";
import MyTransporterPage from "./Apps/Transporter/Profile/MyTransporterPage";
import RequestTransportPage from "./Apps/Transporter/Requests/RequestTransportPage";
import MyTransportRequestsPage from "./Apps/Transporter/Requests/MyTransportRequestsPage";
import TransportRequestPage from "./Apps/Transporter/Requests/TransportRequestPage";
import TransportBoardPage from "./Apps/Transporter/Requests/TransportBoardPage";
import TransporterReviewsPage from "./Apps/Transporter/Reviews/TransporterReviewsPage";
import TransportTripsPage from "./Apps/Transporter/Trips/TripsPage";
import TransportTripForm from "./Apps/Transporter/Trips/TripForm";
import TransportTripDetailsPage from "./Apps/Transporter/Trips/TripDetailsPage";
import MyTransportTripsPage from "./Apps/Transporter/Trips/MyTripsPage";
import MyTripBookingsPage from "./Apps/Transporter/Trips/MyBookingsPage";
import CouriersPage from "./Apps/Delivery/List/CouriersPage";
import CouriersMapPage from "./Apps/Delivery/List/CouriersMapPage";
import CourierDetailsPage from "./Apps/Delivery/Profile/CourierDetailsPage";
import CourierProfileForm from "./Apps/Delivery/Profile/CourierProfileForm";
import MyCourierPage from "./Apps/Delivery/Profile/MyCourierPage";
import RequestDeliveryPage from "./Apps/Delivery/Requests/RequestDeliveryPage";
import MyDeliveryRequestsPage from "./Apps/Delivery/Requests/MyDeliveryRequestsPage";
import DeliveryRequestPage from "./Apps/Delivery/Requests/DeliveryRequestPage";
import DeliveryBoardPage from "./Apps/Delivery/Requests/DeliveryBoardPage";
import CourierReviewsPage from "./Apps/Delivery/Reviews/CourierReviewsPage";
import CourierAlerts from "./Apps/Delivery/Components/CourierAlerts";
import CourierStatisticsPage from "./Apps/Delivery/Admin/CourierStatisticsPage";
import CourierAdminPage from "./Apps/Delivery/Admin/CourierAdminPage";
import CompaniesPage from "./Apps/Companies/List/CompaniesPage";
import CompaniesMapPage from "./Apps/Companies/List/CompaniesMapPage";
import CompanyDetailsPage from "./Apps/Companies/Profile/CompanyDetailsPage";
import CompanyForm from "./Apps/Companies/Profile/CompanyForm";
import MyCompanyPage from "./Apps/Companies/Profile/MyCompanyPage";
import CompanyStatisticsPage from "./Apps/Companies/Admin/CompanyStatisticsPage";
import CompanyAdminPage from "./Apps/Companies/Admin/CompanyAdminPage";
import RestaurantsPage from "./Apps/Restaurants/List/RestaurantsPage";
import RestaurantsMapPage from "./Apps/Restaurants/List/RestaurantsMapPage";
import RestaurantDetailsPage from "./Apps/Restaurants/Profile/RestaurantDetailsPage";
import RestaurantForm from "./Apps/Restaurants/Profile/RestaurantForm";
import MenuPage from "./Apps/Restaurants/Profile/MenuPage";
import MyRestaurantPage from "./Apps/Restaurants/Profile/MyRestaurantPage";
import RestaurantReviewsPage from "./Apps/Restaurants/Reviews/RestaurantReviewsPage";
import RestaurantStatisticsPage from "./Apps/Restaurants/Admin/RestaurantStatisticsPage";
import RestaurantAdminPage from "./Apps/Restaurants/Admin/RestaurantAdminPage";
import TransporterAlerts from "./Apps/Transporter/Components/TransporterAlerts";
import TransporterStatisticsPage from "./Apps/Transporter/Admin/TransporterStatisticsPage";
import TransporterAdminPage from "./Apps/Transporter/Admin/TransporterAdminPage";
import DriversPage from "./Apps/Driver/List/DriversPage";
import DriverAlerts from "./Apps/Driver/Components/DriverAlerts";
import RequestRidePage from "./Apps/Driver/Rides/RequestRidePage";
import MyRidesPage from "./Apps/Driver/Rides/MyRidesPage";
import RideDetailsPage from "./Apps/Driver/Rides/RideDetailsPage";
import DriverRequestsPage from "./Apps/Driver/Rides/DriverRequestsPage";
import DriverProfileForm from "./Apps/Driver/Profile/DriverProfileForm";
import MyDriverProfile from "./Apps/Driver/Profile/MyDriverProfile";
import DriverDetailsPage from "./Apps/Driver/Profile/DriverDetailsPage";
import TripsPage from "./Apps/Driver/Trips/TripsPage";
import TripForm from "./Apps/Driver/Trips/TripForm";
import TripDetailsPage from "./Apps/Driver/Trips/TripDetailsPage";
import MyTaxiPublications from "./Apps/Driver/Profile/MyTaxiPublications";
import TaxiReviewsPage from "./Apps/Driver/Reviews/TaxiReviewsPage";
import WorkerReviewsPage from "./Apps/DailyWorker/Reviews/WorkerReviewsPage";
import SavedWorkersPage from "./Apps/DailyWorker/Saved/SavedWorkersPage";
import TaxiMapPage from "./Apps/Driver/List/TaxiMapPage";
import FavoriteDriversPage from "./Apps/Driver/Profile/FavoriteDriversPage";
import TaxiStatisticsPage from "./Apps/Driver/Admin/TaxiStatisticsPage";
import TaxiModerationPage from "./Apps/Driver/Admin/TaxiModerationPage";



import ProfileLayout from "./Apps/Property/MyProfile/Profile";
import ProfileOverview from "./Apps/Property/MyProfile/ProfileOverview";
import ProfilePropertyList from "./Apps/Property/MyProfile/ProfilePropertyList";
import ProfilePropertyDetails from "./Apps/Property/properties/ProfilePropertyDetails";

import Properties from "./Apps/Property/properties/Properties";
import PropertyDetailsPage from "./Apps/Property/properties/PropertyDetailsPage";
import PublishPropertyPage from "./Apps/Property/propertyInsertForm/PublishPropertyPage";
import SavedPage from "./Apps/Property/saved/SavedPage";
import Alert from "./Apps/Property/Alert/Alert";
import NotificationPage from "./Apps/Property/Notification/NotificationPage";
import SettingPage from "./Components/Settings/SettingsPage";
import FeedbackPage from "./Components/Feedback/FeedbackPage";
import AccountPage from "./Components/Account/AccountPage";

// Roommate components
import RoommatePage from "./Apps/Property/roommate/RoommatePage";
import RoommateDetailsPage from "./Apps/Property/roommate/RoommateDetailsPage";
import RoommateProfileDetails from "./Apps/Property/roommate/RoommateProfileDetails";

import TopBar from "./Components/Home/TopBar";
import Sidebar from "./Apps/Property/Sidebar/Sidebar";
import MiddleContent from "./Components/Home/MiddleContent";
import Footer from "./Components/Footer/Footer";

import Dashboard from "./Apps/Property/Statistic/Dashboard";
import VisitTracker from "./Components/Visits/VisitTracker";
import ExternalListings from "./Apps/Property/externalListings/ExternalListings";
import ExternalListingSources from "./Apps/Property/externalListings/ExternalListingSources";
import UserDetailsPage from "./Components/Users/UserDetailsPage";

import FindByMap from "./Apps/Property/FindByMap/FindByMap";
import SearchPage from "./Apps/Property/Search/SearchPage";
import ReviewsRankingPage from "./Apps/Property/Reviews/ReviewsRankingPage";
import DirectionProvider from "./Components/Home/DirectionProvider";

import KnowledgeCenter from "./Apps/Property/knowledge/KnowledgeCenter";
import KnowledgeDetails from "./Apps/Property/knowledge/KnowledgeDetails";
import KnowledgeManagement from "./Apps/Property/knowledge/KnowledgeManagement";

import PublicProfile from "./Apps/Property/PublicProfile/PublicProfile";


import FurnishedProperties from "./Apps/Property/FurnishedRental/FurnishedProperties";
import FurnishedPropertyDetailsPage from "./Apps/Property/FurnishedRental/FurnishedPropertyDetailsPage";


import Establishments from "./Apps/Property/Establishment/Establishments";
import EstablishmentDetailsPage from "./Apps/Property/Establishment/EstablishmentDetailsPage";
import EstablishmentInsertForm from "./Apps/Property/Establishment/EstablishmentInsertForm";

import ForgotPassword from "./Components/LoginAndSignUp/ForgotPassword";
import ResetPassword from "./Components/LoginAndSignUp/ResetPassword";

import ScrollToTop from "./Components/Home/ScrollToTop";
import EditPropertyPage from "./Apps/Property/propertyInsertForm/EditPropertyPage";
import RoommateEditPage from "./Apps/Property/roommate/RoommateEditPage";
import EstablishmentEditPage from "./Apps/Property/Establishment/EstablishmentEditPage";
import PublicLayout from "./Components/Info/PublicLayout";
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from "./Components/Info/InfoPages";
import ServicesPage from "./Components/Info/ServicesPage";


import PublicationsReviewSection from "./Apps/Property/PublicationReviews/PublicationsReviewSection";
import FeedbackSection from "./Components/Admin/FeedbackReviews/FeedbackSection";

import ServiceSidebar from "./Components/Home/ServiceSidebar";
import { COMPANY_NAV, DELIVERY_NAV, RESTAURANT_NAV, DRIVER_NAV, TRANSPORTER_NAV, VEHICLE_NAV, WORKER_NAV } from "./Components/Home/serviceNavigation";
import { DASHBOARD_NAV, isDashboardPath } from "./Components/Dashboard/dashboardNavigation";
import AboutServicePage from "./Components/Dashboard/About/AboutServicePage";
import AdminSidebar from "./Components/Admin/AdminSidebar";
import AdminRoute, { AdminHome } from "./Components/Admin/AdminRoute";
import AdminRolesPage from "./Components/Admin/AdminRolesPage";
import { AdminUsersPage, AdminVisitsPage } from "./Components/Admin/AdminSectionPages";
import { isAdminPath } from "./Components/Admin/adminSections";
import { useTrackNavigation } from "./Components/navigation/navHistory";
import NativePhotoPicker from "./native/NativePhotoPicker";
import { setupAppLinks } from "./native/appLinks";
import OfflineScreen from "./native/OfflineScreen";
import PullToRefresh from "./native/PullToRefresh";

// -----------------------------------------------------------------------------
// Authentication loader
// -----------------------------------------------------------------------------

async function requireAuth({ request }) {
    // Signed out: come back to this page after signing in.
    const remember = () => {
        const url = new URL(request.url);
        rememberAfterLogin(`${url.pathname}${url.search}`);
    };

    try {
        const response = await axiosInstance.get("/auth/me", {
            withCredentials: true,
        });

        const user = response.data?.user;

        if (!user) {
            remember();
            throw redirect("/login");
        }

        return user;
    } catch (error) {
        if (
            error instanceof Response &&
            error.status >= 300 &&
            error.status < 400
        ) {
            throw error;
        }

        remember();
        throw redirect("/login");
    }
}

// -----------------------------------------------------------------------------
// Persistent layout with TopBar, Sidebar and Footer
// -----------------------------------------------------------------------------




// Vehicles sidebar items: see Components/Home/serviceNavigation.js
// (shared with the vehicles top bar).

function DashboardLayout() {
    // Remember the page at each history step (used by Back / Cancel / Save).
    useTrackNavigation();
    const user = useLoaderData();
    const dispatch = useDispatch();
    const location = useLocation();
    const { t } = useTranslation();

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [activeNav, setActiveNav] = useState("Dashboard");

    useEffect(() => {
        dispatch({
            type: "AUTH_SUCCESS",
            payload: user,
        });
    }, [dispatch, user]);

    const userData = {
        name:
            `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
            "User",

        role: user.role || "Workspace Member",

        avatar:
            user.profileImage ||
            "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100",
    };


    const serviceSidebarConfig = [
        {
            prefix: "/daily-worker",
            titleKey: "workersApp.topbar.title",
            title: "Daily Worker",
            // No "Description" entry: the Daily worker About page is in the dashboard sidebar.
            descriptionPath: "",
            translationKey: "dailyWorker",
            items: WORKER_NAV,
            itemsFirst: true,
        },
        {
            prefix: "/vehicles",
            titleKey: "vehiclesApp.topbar.title",
            // Motos are part of the vehicles service.
            prefixes: ["/vehicles", "/motos"],
            title: "Vehicles",
            // No "Description" entry: the vehicles About page is in the dashboard sidebar.
            descriptionPath: "",
            translationKey: "vehicles",
            items: VEHICLE_NAV,
            itemsFirst: true,
        },
        {
            // Errands and small deliveries: on foot, by bike, motorbike, car or small van.
            prefix: "/delivery-man",
            titleKey: "deliveryApp.topbar.title",
            title: "Delivery Man",
            // No "Description" entry: the Delivery man About page is in the dashboard sidebar.
            descriptionPath: "",
            translationKey: "deliveryMan",
            items: DELIVERY_NAV,
            itemsFirst: true,
        },
        {
            prefix: "/driver",
            titleKey: "driverApp.topbar.title",
            title: "Taxi Driver",
            // No "Description" entry: the Driver About page is in the dashboard sidebar.
            descriptionPath: "",
            translationKey: "driver",
            items: DRIVER_NAV,
            itemsFirst: true,
        },
        {
            // Luggage, furniture and goods moved by a tricycle, a van or a truck.
            prefix: "/transporter",
            titleKey: "transporterApp.topbar.title",
            title: "Transporter",
            // No "Description" entry: the Transporter About page is in the dashboard sidebar.
            descriptionPath: "",
            translationKey: "transporter",
            items: TRANSPORTER_NAV,
            itemsFirst: true,
        },
        {
            // Companies and agencies: pages, services, map, contacts.
            prefix: "/services-companies",
            titleKey: "companyApp.topbar.title",
            title: "Services & Companies",
            // No "Description" entry: the Services & Companies About page is in the dashboard sidebar.
            descriptionPath: "",
            translationKey: "servicesCompanies",
            items: COMPANY_NAV,
            itemsFirst: true,
        },
        {
            // Snacks and restaurants: menus, map, dish search, contacts, reviews.
            prefix: "/restaurants",
            titleKey: "restaurantApp.topbar.title",
            title: "Snacks & Restaurants",
            descriptionPath: "",
            translationKey: "restaurants",
            items: RESTAURANT_NAV,
            itemsFirst: true,
        },
    ];

    const activeServiceSidebar = serviceSidebarConfig.find((service) =>
        (service.prefixes || [service.prefix]).some((prefix) => location.pathname.startsWith(prefix))
    );
    return (
        <Box
            sx={{
                minHeight: "100vh",
                width: "100%",
                maxWidth: "100%",
                display: "flex",
                flexDirection: "column",
                overflowX: "clip",
                bgcolor: "background.default",
            }}
        >
            <VisitTracker />
            {/* Taxi: new requests, prices, "your taxi is here" — on every page */}
            <DriverAlerts />
            {/* Transporter: new requests, prices, job steps — on every page */}
            <TransporterAlerts />
            {/* Delivery man: new requests, prices, delivery steps — on every page */}
            <CourierAlerts />

            <TopBar
                sidebarOpen={sidebarOpen}
                setSidebarOpen={setSidebarOpen}
                user={userData}
            />

            {/* Main application layout */}
            <Box
                sx={{
                    display: "flex",

                    // Mobile: main services bar above the content.
                    // Desktop: main services bar on the left.
                    flexDirection: {
                        xs: "column",
                        md: "row",
                    },

                    flex: 1,
                    minHeight: 0,
                    minWidth: 0,
                    width: "100%",
                    maxWidth: "100%",
                    overflowX: "clip",
                    position: "relative",
                }}
            >
                {/* Main services navigation */}
                <MainSideBar />

                {/* Property sidebar + page content */}
                <Box
                    sx={{
                        display: "flex",
                        flexDirection: "row",
                        flex: 1,
                        minWidth: 0,
                        minHeight: 0,
                        width: "100%",
                        maxWidth: "100%",
                        position: "relative",
                    }}
                >
                    {/* Mobile backdrop */}
                    {sidebarOpen && (
                        <Box
                            onClick={() => setSidebarOpen(false)}
                            sx={{
                                display: {
                                    xs: "block",
                                    md: "none",
                                },
                                position: "fixed",
                                inset: "4rem 0 0",
                                bgcolor: "rgba(0, 0, 0, 0.4)",
                                zIndex: 40,
                            }}
                        />
                    )}

                    {/* Admin panel sidebar, dashboard sidebar (default), service sidebar, or the property sidebar */}
                    {isAdminPath(location.pathname) ? (
                        <AdminSidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
                    ) : isDashboardPath(location.pathname) ? (
                        <ServiceSidebar
                            sidebarOpen={sidebarOpen}
                            setSidebarOpen={setSidebarOpen}
                            title={t("dashboardSidebar.title", "MultiServices")}
                            items={DASHBOARD_NAV}
                            itemsFirst
                        />
                    ) : activeServiceSidebar ? (
                        <ServiceSidebar
                            sidebarOpen={sidebarOpen}
                            setSidebarOpen={setSidebarOpen}
                            title={activeServiceSidebar.titleKey ? t(activeServiceSidebar.titleKey, activeServiceSidebar.title) : activeServiceSidebar.title}
                            descriptionPath={activeServiceSidebar.descriptionPath}
                            translationKey={activeServiceSidebar.translationKey}
                            items={activeServiceSidebar.items}
                            itemsFirst={activeServiceSidebar.itemsFirst}
                        />
                    ) : (
                        <Sidebar
                            sidebarOpen={sidebarOpen}
                            setSidebarOpen={setSidebarOpen}
                            activeNav={activeNav}
                            setActiveNav={setActiveNav}
                        />
                    )}

                    {/* Page content and Footer */}
                    <Box
                        sx={{
                            display: "flex",
                            flexDirection: "column",
                            flex: 1,
                            minWidth: 0,
                            width: "100%",
                            maxWidth: "100%",
                        }}
                    >
                        {/* Page content */}
                        <Box
                            sx={{
                                flex: 1,
                                minWidth: 0,
                                width: "100%",
                                maxWidth: "100%",
                                overflowX: "clip",
                            }}
                        >
                            <ScrollToTop />
                            <Outlet />
                        </Box>

                        {/* Footer */}
                        <Footer />
                    </Box>
                </Box>
            </Box>
        </Box>
    );
}


// -----------------------------------------------------------------------------
// Application routes
// -----------------------------------------------------------------------------

const router = createBrowserRouter([
    {
        path: "/login",
        element: <Login />,
    },
    {
        path: "/forgot-password",
        element: <ForgotPassword />,
    },
    {
        path: "/reset-password/:token",
        element: <ResetPassword />,
    },
    {
        path: "/signin",
        element: <Navigate to="/login" replace />,
    },
    // Share links are answered by the backend (preview card for WhatsApp...);
    // if the site ever serves one itself, open the shared page.
    {
        path: "/s/:type/:id",
        element: <ShareRedirect />,
    },

    // Public pages (no login needed)
    {
        element: <PublicLayout />,
        children: [
            { path: "/services", element: <ServicesPage /> },
            { path: "/about", element: <AboutPage /> },
            { path: "/contact", element: <ContactPage /> },
            { path: "/privacy", element: <PrivacyPage /> },
            { path: "/terms", element: <TermsPage /> },
        ],
    },

    // Authenticated application layout
    {
        id: "dashboard-layout",
        element: <DashboardLayout />,
        loader: requireAuth,
        errorElement: <Navigate to="/login" replace />,


        children: [
            {
                path: "/",
                element: <MiddleContent activeNav="Dashboard" />,
            },
            // Dashboard: what each service offers, entry by entry (dashboard sidebar).
            { path: "/about-services", element: <Navigate to="/about-services/property" replace /> },
            { path: "/about-services/:serviceId", element: <AboutServicePage /> },

            // -----------------------------------------------------------------
            // Properties
            // -----------------------------------------------------------------

            {
                path: "/properties",
                element: <Properties />,
            },
            {
                path: "/properties/:id/edit",
                element: <EditPropertyPage />,
            },
            {
                path: "/properties/publish",
                element: <PublishPropertyPage />,
            },
            {
                path: "/properties/:id",
                element: <PropertyDetailsPage />,
            },
            {
                path: "/property/:id",
                element: <ProfilePropertyDetails />,
            },
            // -----------------------------------------------------------------
            // Furnished Properties
            // -----------------------------------------------------------------

            {
                path: "/furnishedproperties",
                element: <FurnishedProperties />,
            },
            {
                path: "/furnishedproperties/:id",
                element: (
                    <FurnishedPropertyDetailsPage
                        // DetailsComponent={FurnishedPropertyDetails}
                    />
                ),
            },
            // -----------------------------------------------------------------
            // Hotels, Riads and other establishments
            // -----------------------------------------------------------------

            {
                path: "/establishments",
                element: <Establishments />,
            },
            {
                path: "/establishments/publish",
                element: <EstablishmentInsertForm />,
            },
            {
                path: "/establishments/:id/edit",
                element: <EstablishmentEditPage />,
            },
            {
                path: "/establishments/:id",
                element: <EstablishmentDetailsPage />,
            },

            // -----------------------------------------------------------------
            // Roommates
            // -----------------------------------------------------------------

            {
                path: "/roommates",
                element: <RoommatePage />,
            },
            {
                path: "/roommates/:id",
                element: <RoommateDetailsPage />,
            },
            {
                path: "/roommates/:id/edit",
                element: <RoommateEditPage />,
            },
            {
                path: "/roommates/profile/:id",
                element: (
                    <RoommateDetailsPage
                        DetailsComponent={RoommateProfileDetails}
                    />
                ),
            },

            // -----------------------------------------------------------------
            // Other application pages
            // -----------------------------------------------------------------

            {
                path: "/findbymap",
                element: <FindByMap />,
            },
            {
                path: "/search",
                element: <SearchPage />,
            },
            // Requests ("I am looking for..."), property.
            { path: "/requests/new", element: <PropertyRequestFormPage /> },
            // My requests are in My Publication > Requests.
            { path: "/requests/mine", element: <Navigate to="/mypublication?tab=requests" replace /> },
            { path: "/requests/board", element: <PropertyRequestBoardPage /> },
            { path: "/requests/:id", element: <PropertyRequestDetailsPage /> },
            {
                path: "/reviews",
                element: <ReviewsRankingPage />,
            },
            {
                path: "/mypublication",
                element: <ProfilePropertyList />,
            },
            {
                path: "/saved",
                element: <SavedPage />,
            },
            {
                path: "/notificationpage",
                element: <NotificationPage />,
            },
            {
                path: "/alert",
                element: <Alert />,
            },

            // -----------------------------------------------------------------
            // Profile
            // -----------------------------------------------------------------

            {
                path: "/profile",
                element: <ProfileLayout />,
                children: [
                    {
                        index: true,
                        element: <ProfileOverview />,
                    },
                    {
                        path: ":userId",
                        element: <PublicProfile />,
                    },
                ],
            },

            // -----------------------------------------------------------------
            // Dashboard and settings
            // -----------------------------------------------------------------

            {
                path: "/dashboard",
                element: (
                    <AdminRoute section="propertyStatistics">
                        <Dashboard />
                    </AdminRoute>
                ),
            },
            {
                path: "/setting",
                element: <SettingPage />,
            },
            {
                path: "/feedback",
                element: <FeedbackPage />,
            },
            // My account (main service): every service at a glance, my reviews.
            { path: "/account", element: <AccountPage /> },

            // -----------------------------------------------------------------
            // External listings
            // -----------------------------------------------------------------

            {
                path: "/externalListings",
                element: <ExternalListings />,
            },
            {
                path: "/addexternalListings",
                element: (
                    <AdminRoute section="externalListings">
                        <ExternalListingSources />
                    </AdminRoute>
                ),
            },

            // -----------------------------------------------------------------
            // Admin
            // -----------------------------------------------------------------

            // Admin panel home: first page this user can open.
            { path: "/admin", element: <AdminHome /> },
            {
                path: "/admin/users",
                element: (
                    <AdminRoute section="users">
                        <AdminUsersPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/visits",
                element: (
                    <AdminRoute section="visits">
                        <AdminVisitsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/roles",
                element: (
                    <AdminRoute section="roles">
                        <AdminRolesPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/property/requests",
                element: (
                    <AdminRoute section="propertyRequests">
                        <AdminPropertyRequestsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/vehicles/external-listings",
                element: (
                    <AdminRoute section="vehicleExternalListings">
                        <VehicleExternalListingSources />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/vehicles/requests",
                element: (
                    <AdminRoute section="vehicleRequests">
                        <AdminVehicleRequestsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/vehicles/publications",
                element: (
                    <AdminRoute section="vehiclePublications">
                        <VehiclePublicationsReview />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/vehicles/statistics",
                element: (
                    <AdminRoute section="vehicleStatistics">
                        <VehicleStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/publications",
                element: (
                    <AdminRoute section="workerPublications">
                        <WorkerPublicationsReview />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/jobs",
                element: (
                    <AdminRoute section="workerPublications">
                        <JobRequestsReview />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/materials",
                element: (
                    <AdminRoute section="workerPublications">
                        <MaterialsReview />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/wanted",
                element: (
                    <AdminRoute section="workerPublications">
                        <WantedReview />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/driver/statistics",
                element: (
                    <AdminRoute section="taxiStatistics">
                        <TaxiStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/delivery-man/statistics",
                element: (
                    <AdminRoute section="courierStatistics">
                        <CourierStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/delivery-man/moderation",
                element: (
                    <AdminRoute section="courierModeration">
                        <CourierAdminPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/delivery-man/portfolio",
                element: (
                    <AdminRoute section="courierModeration">
                        <PortfolioReview service="courier" api="/courier/admin/portfolio" section="courierModeration" profilePath={(id) => `/admin/users/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/services-companies/statistics",
                element: (
                    <AdminRoute section="companyStatistics">
                        <CompanyStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/services-companies/moderation",
                element: (
                    <AdminRoute section="companyModeration">
                        <CompanyAdminPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/services-companies/portfolio",
                element: (
                    <AdminRoute section="companyModeration">
                        <PortfolioReview service="company" api="/company/admin/portfolio" section="companyModeration" profilePath={(id) => `/admin/users/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/restaurants/statistics",
                element: (
                    <AdminRoute section="restaurantStatistics">
                        <RestaurantStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/restaurants/moderation",
                element: (
                    <AdminRoute section="restaurantModeration">
                        <RestaurantAdminPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/restaurants/portfolio",
                element: (
                    <AdminRoute section="restaurantModeration">
                        <PortfolioReview service="restaurant" api="/restaurant/admin/portfolio" section="restaurantModeration" profilePath={(id) => `/admin/users/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/transporter/statistics",
                element: (
                    <AdminRoute section="transporterStatistics">
                        <TransporterStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/reviews",
                element: (
                    <AdminRoute section="reviewsModeration">
                        <ReviewsModerationPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/driver/portfolio",
                element: (
                    <AdminRoute section="taxiModeration">
                        <PortfolioReview service="driver" api="/driver/admin/portfolio" section="taxiModeration" profilePath={(id) => `/admin/users/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/transporter/portfolio",
                element: (
                    <AdminRoute section="transporterModeration">
                        <PortfolioReview service="transporter" api="/transporter/admin/portfolio" section="transporterModeration" profilePath={(id) => `/admin/users/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/transporter/moderation",
                element: (
                    <AdminRoute section="transporterModeration">
                        <TransporterAdminPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/driver/moderation",
                element: (
                    <AdminRoute section="taxiModeration">
                        <TaxiModerationPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/statistics",
                element: (
                    <AdminRoute section="workerStatistics">
                        <WorkerStatisticsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/external-profiles",
                element: (
                    <AdminRoute section="workerExternalProfiles">
                        <WorkerExternalProfileSources />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/daily-worker/portfolio",
                element: (
                    <AdminRoute section="workerPublications">
                        <PortfolioReview service="workers" api="/workers/admin/portfolio" section="workerPublications" profilePath={(id) => `/daily-worker/user/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/vehicles/portfolio",
                element: (
                    <AdminRoute section="vehiclePublications">
                        <PortfolioReview service="vehicles" api="/vehicles/admin/portfolio" section="vehiclePublications" profilePath={(id) => `/vehicles/profile/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/users/:userId",
                element: (
                    <AdminRoute section="users">
                        <UserDetailsPage />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/knowledge",
                element: (
                    <AdminRoute section="knowledge">
                        <KnowledgeManagement />
                    </AdminRoute>
                ),
            },
            // -----------------------------------------------------------------
            // Admin moderation
            // -----------------------------------------------------------------

            {
                path: "/admin/publications",
                element: (
                    <AdminRoute section="propertyPublications">
                        <PublicationsReviewSection />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/portfolio",
                element: (
                    <AdminRoute section="propertyPublications">
                        <PortfolioReview service="property" api="/property/dashboard/portfolio" section="propertyPublications" profilePath={(id) => `/profile/${id}`} />
                    </AdminRoute>
                ),
            },
            {
                path: "/admin/feedback",
                element: (
                    <AdminRoute section="feedback">
                        <FeedbackSection />
                    </AdminRoute>
                ),
            },

            // -----------------------------------------------------------------
            // Knowledge center
            // -----------------------------------------------------------------

            {
                path: "/knowledge",
                element: <KnowledgeCenter />,
            },
            {
                path: "/knowledge/:id",
                element: <KnowledgeDetails />,
            },
            // -----------------------------------------------------------------
            // Other services - Description pages
            // -----------------------------------------------------------------

            {
                path: "/vehicles/description",
                element: <VehiclesDescription />,
            },

            // Vehicles service
            // key: /vehicles and /motos are two pages (filters reset on switch).
            { path: "/vehicles", element: <VehiclesPage key="car" category="car" /> },
            { path: "/vehicles/publish", element: <PublishVehiclePage /> },
            { path: "/motos", element: <VehiclesPage key="moto" category="moto" /> },
            { path: "/motos/publish", element: <PublishMotoPage /> },
            { path: "/vehicles/map", element: <VehiclesMapPage /> },
            { path: "/vehicles/search", element: <VehicleSearchPage /> },
            // Requests ("I am looking for..."), vehicles and spare parts (before /vehicles/:id).
            { path: "/vehicles/requests/new", element: <VehicleRequestFormPage /> },
            // My requests are in My vehicles > Requests.
            { path: "/vehicles/requests/mine", element: <Navigate to="/vehicles/mine?section=requests" replace /> },
            { path: "/vehicles/requests/board", element: <VehicleRequestBoardPage /> },
            // Listings of other websites (Avito, Moteur.ma...): live search + collected listings.
            { path: "/vehicles/external", element: <VehicleExternalListingsPage /> },
            { path: "/vehicles/requests/:id", element: <VehicleRequestDetailsPage /> },
            // Old address of the vehicles publication reviews (now in the admin panel).
            { path: "/vehicles/admin/publications", element: <Navigate to="/admin/vehicles/publications" replace /> },
            { path: "/vehicles/mine", element: <MyVehiclesPage /> },
            { path: "/vehicles/alerts", element: <VehicleAlertsPage /> },
            { path: "/vehicles/reviews", element: <VehicleReviewsPage /> },
            { path: "/vehicles/saved", element: <SavedVehiclesPage /> },
            // Car and motorcycle spare parts (before /vehicles/:id).
            { path: "/vehicles/parts", element: <SparePartsPage /> },
            { path: "/vehicles/parts/publish", element: <SparePartForm /> },
            { path: "/vehicles/parts/:id", element: <SparePartDetailsPage /> },
            { path: "/vehicles/parts/:id/edit", element: <EditSparePartPage /> },
            { path: "/vehicles/profile", element: <MyVehicleProfile /> },
            { path: "/vehicles/profile/:userId", element: <VehiclePublicProfile /> },
            { path: "/vehicles/:id", element: <VehicleDetailsPage /> },
            { path: "/vehicles/:id/edit", element: <EditVehiclePage /> },
            {
                path: "/daily-worker/description",
                element: <DailyWorkerDescription />,
            },
            // Daily worker: find a worker, publish / manage my worker profile.
            { path: "/daily-worker", element: <WorkersPage /> },
            { path: "/daily-worker/map", element: <WorkersMapPage /> },
            { path: "/daily-worker/search", element: <WorkerSearchPage /> },
            { path: "/daily-worker/external", element: <WorkerExternalProfilesPage /> },
            { path: "/daily-worker/publish", element: <WorkerProfileForm /> },
            { path: "/daily-worker/me", element: <MyWorkerProfile /> },
            { path: "/daily-worker/user/:userId", element: <WorkerByUserRedirect /> },
            // Job requests: clients post, matching workers answer.
            { path: "/daily-worker/jobs/new", element: <JobRequestForm /> },
            { path: "/daily-worker/jobs/mine", element: <MyJobRequests /> },
            { path: "/daily-worker/jobs/for-me", element: <JobsForMe /> },
            { path: "/daily-worker/jobs/:id", element: <JobRequestDetails /> },
            { path: "/daily-worker/jobs/:id/edit", element: <JobRequestForm /> },
            { path: "/daily-worker/materials", element: <MaterialsPage /> },
            // Wanted ads (before /daily-worker/materials/:id)
            { path: "/daily-worker/materials/wanted", element: <WantedPage /> },
            { path: "/daily-worker/materials/wanted/new", element: <WantedForm /> },
            { path: "/daily-worker/materials/wanted/:id", element: <WantedDetails /> },
            { path: "/daily-worker/materials/wanted/:id/edit", element: <WantedForm /> },
            { path: "/daily-worker/publications", element: <MyWorkerPublications /> },
            { path: "/daily-worker/reviews", element: <WorkerReviewsPage /> },
            { path: "/daily-worker/saved", element: <SavedWorkersPage /> },
            { path: "/daily-worker/materials/new", element: <MaterialForm /> },
            { path: "/daily-worker/materials/mine", element: <MyMaterials /> },
            { path: "/daily-worker/materials/:id", element: <MaterialDetails /> },
            { path: "/daily-worker/materials/:id/edit", element: <MaterialForm /> },
            { path: "/daily-worker/:id", element: <WorkerDetailsPage /> },
            // Delivery man: fixed paths first, /delivery-man/:id last.
            { path: "/delivery-man", element: <CouriersPage key="all" /> },
            { path: "/delivery-man/description", element: <Navigate to="/about-services/delivery-man" replace /> },
            { path: "/delivery-man/map", element: <CouriersMapPage /> },
            { path: "/delivery-man/saved", element: <CouriersPage key="saved" savedOnly /> },
            { path: "/delivery-man/request", element: <RequestDeliveryPage /> },
            { path: "/delivery-man/my-requests", element: <MyDeliveryRequestsPage /> },
            { path: "/delivery-man/requests/:id", element: <DeliveryRequestPage /> },
            { path: "/delivery-man/board", element: <DeliveryBoardPage key="board" /> },
            { path: "/delivery-man/jobs", element: <DeliveryBoardPage key="jobs" jobs /> },
            { path: "/delivery-man/publish", element: <CourierProfileForm /> },
            { path: "/delivery-man/me", element: <MyCourierPage /> },
            { path: "/delivery-man/reviews", element: <CourierReviewsPage /> },
            { path: "/delivery-man/:id", element: <CourierDetailsPage /> },
            {
                path: "/driver/description",
                element: <DriverDescription />,
            },
            // Driver (taxi): fixed paths first, /driver/:id last.
            { path: "/driver", element: <DriversPage /> },
            { path: "/driver/map", element: <TaxiMapPage /> },
            { path: "/driver/favorites", element: <FavoriteDriversPage /> },
            { path: "/driver/request", element: <RequestRidePage key="ride" /> },
            { path: "/driver/parcel", element: <RequestRidePage key="parcel" service="parcel" /> },
            { path: "/driver/parcels", element: <DriverRequestsPage key="parcels" parcelsOnly /> },
            { path: "/driver/rides", element: <MyRidesPage /> },
            { path: "/driver/rides/:id", element: <RideDetailsPage /> },
            { path: "/driver/requests", element: <DriverRequestsPage key="requests" /> },
            { path: "/driver/publish", element: <DriverProfileForm /> },
            { path: "/driver/me", element: <MyDriverProfile /> },
            { path: "/driver/publications", element: <MyTaxiPublications /> },
            { path: "/driver/reviews", element: <TaxiReviewsPage /> },
            { path: "/driver/trips", element: <TripsPage /> },
            { path: "/driver/trips/new", element: <TripForm /> },
            { path: "/driver/trips/:id", element: <TripDetailsPage /> },
            { path: "/driver/trips/:id/edit", element: <TripForm /> },
            { path: "/driver/:id", element: <DriverDetailsPage /> },
            // Transporter: fixed paths first, /transporter/:id last.
            { path: "/transporter", element: <TransportersPage key="all" /> },
            { path: "/transporter/description", element: <Navigate to="/about-services/transporter" replace /> },
            { path: "/transporter/saved", element: <TransportersPage key="saved" savedOnly /> },
            { path: "/transporter/request", element: <RequestTransportPage /> },
            { path: "/transporter/my-requests", element: <MyTransportRequestsPage /> },
            { path: "/transporter/requests/:id", element: <TransportRequestPage /> },
            { path: "/transporter/board", element: <TransportBoardPage key="board" /> },
            { path: "/transporter/jobs", element: <TransportBoardPage key="jobs" jobs /> },
            { path: "/transporter/publish", element: <TransporterProfileForm /> },
            { path: "/transporter/me", element: <MyTransporterPage /> },
            { path: "/transporter/reviews", element: <TransporterReviewsPage /> },
            // Return trips: free space between cities ("new" before ":id").
            { path: "/transporter/trips", element: <TransportTripsPage /> },
            { path: "/transporter/trips/new", element: <TransportTripForm key="new" /> },
            { path: "/transporter/trips/:id/edit", element: <TransportTripForm key="edit" /> },
            { path: "/transporter/trips/:id", element: <TransportTripDetailsPage /> },
            { path: "/transporter/my-trips", element: <MyTransportTripsPage /> },
            { path: "/transporter/bookings", element: <MyTripBookingsPage /> },
            { path: "/transporter/:id", element: <TransporterDetailsPage /> },
            // Services & Companies: fixed paths first, /services-companies/:id last.
            { path: "/services-companies", element: <CompaniesPage key="all" /> },
            { path: "/services-companies/description", element: <Navigate to="/about-services/services-companies" replace /> },
            { path: "/services-companies/map", element: <CompaniesMapPage /> },
            { path: "/services-companies/saved", element: <CompaniesPage key="saved" savedOnly /> },
            { path: "/services-companies/publish", element: <CompanyForm /> },
            { path: "/services-companies/me", element: <MyCompanyPage /> },
            { path: "/services-companies/:id", element: <CompanyDetailsPage /> },
            // Snacks & Restaurants: fixed paths first, /restaurants/:id last.
            { path: "/restaurants", element: <RestaurantsPage key="all" /> },
            { path: "/restaurants/description", element: <Navigate to="/about-services/restaurants" replace /> },
            { path: "/restaurants/map", element: <RestaurantsMapPage /> },
            { path: "/restaurants/saved", element: <RestaurantsPage key="saved" savedOnly /> },
            { path: "/restaurants/publish", element: <RestaurantForm /> },
            { path: "/restaurants/menu", element: <MenuPage /> },
            { path: "/restaurants/me", element: <MyRestaurantPage /> },
            { path: "/restaurants/reviews", element: <RestaurantReviewsPage /> },
            { path: "/restaurants/:id", element: <RestaurantDetailsPage /> },
        ],
    },

    // Not found
    {
        path: "*",
        element: <NotFound />,
    },
]);

// -----------------------------------------------------------------------------
// App
// -----------------------------------------------------------------------------

export default function App() {
    // Android app: links to the website open the right page of the app.
    useEffect(() => setupAppLinks((path) => router.navigate(path)), []);

    return (
        <DirectionProvider>
            <RouterProvider router={router} />
            {/* Android app: "Take a photo / Choose from gallery" for every photo field */}
            <NativePhotoPicker />
            {/* No internet: full screen in the app, a small bar on the website */}
            <OfflineScreen />
            {/* Android app: pull down from the top to reload the page */}
            <PullToRefresh />
        </DirectionProvider>
    );
}
