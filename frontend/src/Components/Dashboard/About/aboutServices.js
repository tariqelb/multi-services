// src/Components/Dashboard/About/aboutServices.js
//
// What the About pages show (Dashboard sidebar > About ...). Texts are in the
// translation files under "aboutServices.<service>":
//   title, intro, highlights.{one,two,three}
//   entries.<entry>.{what,how}        one per entry of the service's sidebar
//   menu.<item>                       the top bar profile menu in that service
// Keep "entries" in the same order as the service's sidebar.

import {
    Apartment,
    BookmarksOutlined,
    BuildOutlined,
    BusinessCenterOutlined,
    CampaignOutlined,
    EventSeatOutlined,
    ForkRightOutlined,
    HailOutlined,
    HandymanOutlined,
    AssignmentOutlined,
    PersonSearchOutlined,
    RouteOutlined,
    ShoppingBagOutlined,
    CloudUpload,
    DirectionsCarOutlined,
    EngineeringOutlined,
    FeedbackOutlined,
    HomeWork,
    Hotel,
    LibraryBooksOutlined,
    LocalShippingOutlined,
    FavoriteBorderOutlined,
    BookmarkBorderOutlined,
    Inventory2Outlined,
    MoveToInboxOutlined,
    WorkHistoryOutlined,
    LocalTaxiOutlined,
    ManageSearch,
    MenuBook,
    NotificationsActiveOutlined,
    NotificationsOutlined,
    PeopleAlt,
    PersonOutlined,
    PostAddOutlined,
    Public,
    ReviewsOutlined,
    SettingsOutlined,
    TravelExplore,
    TwoWheelerOutlined,
} from "@mui/icons-material";
import { DeliveryRiderSvgIcon } from "../../ui/icons/DeliveryRiderIcon";

/** Profile menu of the top bar (same order as in TopBar). */
export const MENU_ITEMS = [
    { key: "profile", labelKey: "topbar.myProfile", label: "My Profile", Icon: PersonOutlined },
    { key: "notification", labelKey: "topbar.notification", label: "Notification", Icon: NotificationsOutlined },
    { key: "publication", labelKey: "topbar.myPublication", label: "My Publication", Icon: LibraryBooksOutlined },
    { key: "saved", labelKey: "topbar.saved", label: "Saved", Icon: BookmarksOutlined },
    { key: "feedback", labelKey: "topbar.feedback", label: "Feedback", Icon: FeedbackOutlined },
    { key: "alert", labelKey: "topbar.alert", label: "Alert", Icon: NotificationsActiveOutlined },
    { key: "settings", labelKey: "topbar.settings", label: "Settings", Icon: SettingsOutlined },
];

const SHARED_MENU = { notification: "/notificationpage", feedback: "/feedback", settings: "/setting" };

export const ABOUT_SERVICES = [
    {
        id: "property",
        status: "live",
        Icon: HomeWork,
        color: "#2563EB",
        home: "/properties",
        entries: [
            { key: "findProperty", path: "/properties", labelKey: "sidebar.properties", label: "Find a Property", Icon: HomeWork },
            { key: "findRoommate", path: "/roommates", labelKey: "sidebar.findRoommate", label: "Find a Roommate", Icon: PeopleAlt },
            { key: "furnished", path: "/furnishedProperties", labelKey: "sidebar.furnishedProperties", label: "Find Furnished Rental", Icon: Apartment },
            { key: "establishments", path: "/establishments", labelKey: "sidebar.establishments", label: "Find Hotels & Riads", Icon: Hotel },
            { key: "externalListings", path: "/externalListings", labelKey: "sidebar.externalListing", label: "External listing", Icon: Public },
            { key: "search", path: "/search", labelKey: "sidebar.search", label: "Search", Icon: ManageSearch },
            { key: "findByMap", path: "/findbymap", labelKey: "sidebar.findbymap", label: "Find by map", Icon: TravelExplore },
            { key: "publishProperty", path: "/properties/publish", labelKey: "sidebar.publish", label: "Publish a Property", Icon: CloudUpload },
            { key: "publishEstablishment", path: "/establishments/publish", labelKey: "sidebar.publishEstablishment", label: "Publish an Establishment", Icon: CloudUpload },
            { key: "postRequest", path: "/requests/new", labelKey: "requests.nav.post", label: "Post a request", Icon: PostAddOutlined },
            { key: "requestBoard", path: "/requests/board", labelKey: "requests.nav.board", label: "Requests board", Icon: CampaignOutlined },
            { key: "reviews", path: "/reviews", labelKey: "sidebar.reviews", label: "Reviews", Icon: ReviewsOutlined },
            { key: "knowledge", path: "/knowledge", labelKey: "sidebar.knowledge", label: "Knowledge Center", Icon: MenuBook },
        ],
        menu: { profile: "/profile", publication: "/mypublication", saved: "/saved", alert: "/alert", ...SHARED_MENU },
    },
    {
        id: "vehicles",
        status: "live",
        Icon: DirectionsCarOutlined,
        color: "#EA580C",
        home: "/vehicles",
        entries: [
            { key: "findVehicle", path: "/vehicles", labelKey: "vehiclesApp.sidebar.browse", label: "Find a vehicle", Icon: DirectionsCarOutlined },
            { key: "motos", path: "/motos", labelKey: "vehiclesApp.sidebar.browseMotos", label: "Motos & bikes", Icon: TwoWheelerOutlined },
            { key: "parts", path: "/vehicles/parts", labelKey: "vehiclesApp.sidebar.parts", label: "Spare parts", Icon: BuildOutlined },
            { key: "search", path: "/vehicles/search", labelKey: "vehiclesApp.sidebar.search", label: "Search", Icon: ManageSearch },
            { key: "map", path: "/vehicles/map", labelKey: "vehiclesApp.sidebar.map", label: "Find on map", Icon: TravelExplore },
            { key: "external", path: "/vehicles/external", labelKey: "vehicleExternal.nav", label: "External listing", Icon: Public },
            { key: "publishVehicle", path: "/vehicles/publish", labelKey: "vehiclesApp.sidebar.publish", label: "Publish a vehicle", Icon: CloudUpload },
            { key: "publishMoto", path: "/motos/publish", labelKey: "vehiclesApp.sidebar.publishMoto", label: "Publish a moto or bike", Icon: CloudUpload },
            { key: "publishPart", path: "/vehicles/parts/publish", labelKey: "vehiclesApp.sidebar.publishPart", label: "Publish a spare part", Icon: CloudUpload },
            { key: "postRequest", path: "/vehicles/requests/new", labelKey: "requests.nav.post", label: "Post a request", Icon: PostAddOutlined },
            { key: "requestBoard", path: "/vehicles/requests/board", labelKey: "requests.nav.board", label: "Requests board", Icon: CampaignOutlined },
            { key: "mine", path: "/vehicles/mine", labelKey: "topbar.myPublication", label: "My Publication", Icon: LibraryBooksOutlined },
            { key: "reviews", path: "/vehicles/reviews", labelKey: "vehiclesApp.sidebar.reviews", label: "Reviews", Icon: ReviewsOutlined },
        ],
        menu: { profile: "/vehicles/profile", publication: "/vehicles/mine", saved: "/vehicles/saved", alert: "/vehicles/alerts", ...SHARED_MENU },
    },
    {
        id: "daily-worker",
        status: "live",
        Icon: EngineeringOutlined,
        color: "#0D9488",
        home: "/daily-worker",
        entries: [
            { key: "findWorker", path: "/daily-worker", labelKey: "workersApp.sidebar.browse", label: "Find a worker", Icon: EngineeringOutlined },
            { key: "search", path: "/daily-worker/search", labelKey: "workersApp.sidebar.search", label: "Search", Icon: ManageSearch },
            { key: "map", path: "/daily-worker/map", labelKey: "workersApp.sidebar.map", label: "Find on map", Icon: TravelExplore },
            { key: "external", path: "/daily-worker/external", labelKey: "workerExternal.nav", label: "Other websites", Icon: Public },
            { key: "materials", path: "/daily-worker/materials", labelKey: "workersApp.sidebar.materials", label: "Material market", Icon: HandymanOutlined },
            { key: "publish", path: "/daily-worker/publish", labelKey: "workersApp.sidebar.publish", label: "Publish my profile", Icon: CloudUpload },
            { key: "postJob", path: "/daily-worker/jobs/new", labelKey: "workersApp.sidebar.postJob", label: "Post a job", Icon: PostAddOutlined },
            { key: "sellMaterial", path: "/daily-worker/materials/new", labelKey: "workersApp.sidebar.sellMaterial", label: "Sell or rent material", Icon: ShoppingBagOutlined },
            { key: "wantMaterial", path: "/daily-worker/materials/wanted/new", labelKey: "workersApp.sidebar.wantMaterial", label: "Look for material", Icon: PersonSearchOutlined },
            { key: "saved", path: "/daily-worker/saved", labelKey: "workersApp.sidebar.saved", label: "Saved profiles", Icon: BookmarkBorderOutlined },
            { key: "jobsForMe", path: "/daily-worker/jobs/for-me", labelKey: "workersApp.sidebar.jobsForMe", label: "Jobs for me", Icon: CampaignOutlined },
            { key: "myJobs", path: "/daily-worker/jobs/mine", labelKey: "workersApp.sidebar.myJobs", label: "My job requests", Icon: AssignmentOutlined },
            { key: "myMaterials", path: "/daily-worker/materials/mine", labelKey: "workersApp.sidebar.myMaterials", label: "My material", Icon: HandymanOutlined },
            { key: "reviews", path: "/daily-worker/reviews", labelKey: "workersApp.sidebar.reviews", label: "Reviews", Icon: ReviewsOutlined },
        ],
        menu: { profile: "/daily-worker/me", publication: "/daily-worker/publications", ...SHARED_MENU },
    },
    {
        id: "driver",
        status: "live",
        Icon: LocalTaxiOutlined,
        color: "#CA8A04",
        home: "/driver",
        entries: [
            { key: "drivers", path: "/driver", labelKey: "driverApp.nav.drivers", label: "Taxi drivers", Icon: LocalTaxiOutlined },
            { key: "map", path: "/driver/map", labelKey: "driverApp.nav.map", label: "Taxis on the map", Icon: TravelExplore },
            { key: "ask", path: "/driver/request", labelKey: "driverApp.nav.ask", label: "Ask for a taxi", Icon: HailOutlined },
            { key: "parcel", path: "/driver/parcel", labelKey: "driverApp.nav.parcel", label: "Send a parcel", Icon: Inventory2Outlined },
            { key: "myRides", path: "/driver/rides", labelKey: "driverApp.nav.myRides", label: "My rides", Icon: RouteOutlined },
            { key: "trips", path: "/driver/trips", labelKey: "driverApp.nav.trips", label: "Shared trips", Icon: EventSeatOutlined },
            { key: "requests", path: "/driver/requests", labelKey: "driverApp.nav.requests", label: "Ride requests", Icon: CampaignOutlined },
            { key: "parcelRequests", path: "/driver/parcels", labelKey: "driverApp.nav.parcelRequests", label: "Parcel requests", Icon: MoveToInboxOutlined },
            { key: "postTrip", path: "/driver/trips/new", labelKey: "driverApp.nav.postTrip", label: "Post a trip", Icon: ForkRightOutlined },
            { key: "favorites", path: "/driver/favorites", labelKey: "driverApp.nav.favorites", label: "My favourite drivers", Icon: FavoriteBorderOutlined },
            { key: "myProfile", path: "/driver/me", labelKey: "driverApp.nav.myProfile", label: "My driver profile", Icon: PersonOutlined },
            { key: "reviews", path: "/driver/reviews", labelKey: "driverApp.nav.reviews", label: "Reviews", Icon: ReviewsOutlined },
        ],
        menu: { profile: "/driver/me", publication: "/driver/publications", ...SHARED_MENU },
    },
    {
        id: "transporter",
        status: "live",
        Icon: LocalShippingOutlined,
        color: "#0891B2",
        home: "/transporter",
        entries: [
            { key: "transporters", path: "/transporter", labelKey: "transporterApp.nav.transporters", label: "Transporters", Icon: LocalShippingOutlined },
            { key: "request", path: "/transporter/request", labelKey: "transporterApp.nav.request", label: "Post a request", Icon: PostAddOutlined },
            { key: "myRequests", path: "/transporter/my-requests", labelKey: "transporterApp.nav.myRequests", label: "My transport requests", Icon: AssignmentOutlined },
            { key: "saved", path: "/transporter/saved", labelKey: "transporterApp.nav.saved", label: "Saved transporters", Icon: BookmarkBorderOutlined },
            { key: "board", path: "/transporter/board", labelKey: "transporterApp.nav.board", label: "Requests for me", Icon: CampaignOutlined },
            { key: "jobs", path: "/transporter/jobs", labelKey: "transporterApp.nav.jobs", label: "My jobs", Icon: WorkHistoryOutlined },
            { key: "me", path: "/transporter/me", labelKey: "transporterApp.nav.me", label: "My transporter profile", Icon: PersonOutlined },
            { key: "reviews", path: "/transporter/reviews", labelKey: "transporterApp.nav.reviews", label: "Reviews", Icon: ReviewsOutlined },
        ],
        menu: { profile: "/transporter/me", publication: "/transporter/my-requests", saved: "/transporter/saved", ...SHARED_MENU },
    },
    // Not available yet: a short description and the link to its presentation page.
    { id: "delivery-man", status: "soon", Icon: DeliveryRiderSvgIcon, color: "#DB2777", home: "/delivery-man/description" },
    { id: "services-companies", status: "soon", Icon: BusinessCenterOutlined, color: "#7C3AED", home: "/services-companies/description" },
];

/** Translation key of a service ("services-companies" -> "servicesCompanies"). */
export const textKey = (id) => id.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());

export const aboutServiceById = (id) => ABOUT_SERVICES.find((service) => service.id === id) || null;
