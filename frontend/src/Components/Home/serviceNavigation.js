// src/Components/Home/serviceNavigation.js
//
// Navigation of each service, shared by its sidebar (ServiceSidebar) and its
// top bar (TopBar). Add a service here to give it its own sidebar items
// and profile menu entries.
//
//   prefixes  paths that belong to the service
//   nav       pages of the service (its sidebar items)
//   menu      profile menu of the top bar: My Profile, Notification,
//             My Publication, Saved, Feedback, Alert, Settings (paths of the service)
//
// Item: { path, labelKey, label, icon, exact, match, active }
//   active: (location) => boolean, when the path alone cannot tell (?category=part)
//   icon:  key of the icon (see ITEM_ICONS in ServiceSidebar and TopBar)
//   exact: active only on that exact path

import { isDashboardPath } from "../Dashboard/dashboardNavigation";

export const VEHICLE_NAV = [
    { path: "/vehicles", exact: true, labelKey: "vehiclesApp.sidebar.browse", label: "Find a vehicle", icon: "browse" },
    { path: "/motos", exact: true, labelKey: "vehiclesApp.sidebar.browseMotos", label: "Motos & bikes", icon: "browseMoto" },
    { path: "/vehicles/parts", exact: true, labelKey: "vehiclesApp.sidebar.parts", label: "Spare parts", icon: "parts" },
    // One search for cars, motos & bikes and spare parts, with a map (like the property "Search").
    { path: "/vehicles/search", exact: true, labelKey: "vehiclesApp.sidebar.search", label: "Search", icon: "search" },
    { path: "/vehicles/map", exact: true, labelKey: "vehiclesApp.sidebar.map", label: "Find on map", icon: "map" },
    // Listings of other websites (Avito, Moteur.ma...), like the property "External listing".
    { path: "/vehicles/external", exact: true, labelKey: "vehicleExternal.nav", label: "External listing", icon: "external" },
    { path: "/vehicles/publish", exact: true, labelKey: "vehiclesApp.sidebar.publish", label: "Publish a vehicle", icon: "publish" },
    { path: "/motos/publish", exact: true, labelKey: "vehiclesApp.sidebar.publishMoto", label: "Publish a moto or bike", icon: "publishMoto" },
    { path: "/vehicles/parts/publish", exact: true, labelKey: "vehiclesApp.sidebar.publishPart", label: "Publish a spare part", icon: "publish" },
    // Requests: "I am looking for..." (post one / board for dealers and owners).
    {
        path: "/vehicles/requests/new",
        labelKey: "requests.nav.post",
        label: "Post a request",
        icon: "postRequest",
        active: (location) => location.pathname === "/vehicles/requests/new" && !/category=part/.test(location.search),
    },
    // The same form for a spare part, with photos of the part.
    {
        path: "/vehicles/requests/new?category=part",
        labelKey: "requests.nav.lookPart",
        label: "Look for a spare part",
        icon: "lookPart",
        active: (location) => location.pathname === "/vehicles/requests/new" && /category=part/.test(location.search),
    },
    { path: "/vehicles/requests/board", exact: true, labelKey: "requests.nav.board", label: "Requests board", icon: "requestBoard" },
    // My Publication, Saved and Alerts are in the profile menu of the top bar
    // (My Publication: vehicles, motos & bikes, spare parts and my requests).
    { path: "/vehicles/reviews", exact: true, labelKey: "vehiclesApp.sidebar.reviews", label: "Reviews", icon: "reviews" },
];

// Daily worker: find a worker, publish / manage my (one) worker profile.
export const WORKER_NAV = [
    // Find
    { path: "/daily-worker", exact: true, labelKey: "workersApp.sidebar.browse", label: "Find a worker", icon: "worker" },
    // One search for workers, material and wanted ads, with a map (like the property and vehicle "Search").
    { path: "/daily-worker/search", exact: true, labelKey: "workersApp.sidebar.search", label: "Search", icon: "search" },
    { path: "/daily-worker/map", exact: true, labelKey: "workersApp.sidebar.map", label: "Find on map", icon: "map" },
    { path: "/daily-worker/external", exact: true, labelKey: "workerExternal.nav", label: "Other websites", icon: "external" },
    // Active on the market, the wanted ads and their pages (not on "new", "mine", "edit").
    {
        path: "/daily-worker/materials",
        match: /^\/daily-worker\/materials(\/wanted)?(\/(?!new$|mine$)[^/]+)?$/,
        labelKey: "workersApp.sidebar.materials",
        label: "Material market",
        icon: "materials",
    },
    // Publish
    { path: "/daily-worker/publish", exact: true, labelKey: "workersApp.sidebar.publish", label: "Publish my profile", icon: "publish" },
    { path: "/daily-worker/jobs/new", exact: true, labelKey: "workersApp.sidebar.postJob", label: "Post a job", icon: "postRequest" },
    { path: "/daily-worker/materials/new", exact: true, labelKey: "workersApp.sidebar.sellMaterial", label: "Sell or rent material", icon: "sellMaterial" },
    { path: "/daily-worker/materials/wanted/new", exact: true, labelKey: "workersApp.sidebar.wantMaterial", label: "Look for material", icon: "wantMaterial" },
    // Mine
    // My worker profile is in the top bar ("My profile"); the sidebar keeps the workers I saved.
    { path: "/daily-worker/saved", exact: true, labelKey: "workersApp.sidebar.saved", label: "Saved profiles", icon: "saved" },
    { path: "/daily-worker/jobs/for-me", exact: true, labelKey: "workersApp.sidebar.jobsForMe", label: "Jobs for me", icon: "requestBoard" },
    { path: "/daily-worker/jobs/mine", exact: true, labelKey: "workersApp.sidebar.myJobs", label: "My job requests", icon: "myRequests" },
    { path: "/daily-worker/materials/mine", exact: true, labelKey: "workersApp.sidebar.myMaterials", label: "My material", icon: "myMaterials" },
    { path: "/daily-worker/reviews", exact: true, labelKey: "workersApp.sidebar.reviews", label: "Reviews", icon: "reviews" },
];

// Driver (taxi): ask for a taxi, drivers, shared trips; then the driver's pages.
export const DRIVER_NAV = [
    // Find
    { path: "/driver", exact: true, labelKey: "driverApp.nav.drivers", label: "Taxi drivers", icon: "taxi" },
    { path: "/driver/map", exact: true, labelKey: "driverApp.nav.map", label: "Taxis on the map", icon: "map" },
    { path: "/driver/request", exact: true, labelKey: "driverApp.nav.ask", label: "Ask for a taxi", icon: "askTaxi" },
    { path: "/driver/parcel", exact: true, labelKey: "driverApp.nav.parcel", label: "Send a parcel", icon: "parcel" },
    { path: "/driver/rides", match: /^\/driver\/rides(\/[^/]+)?$/, labelKey: "driverApp.nav.myRides", label: "My rides", icon: "myRides" },
    { path: "/driver/trips", match: /^\/driver\/trips(\/(?!new$)[^/]+(\/edit)?)?$/, labelKey: "driverApp.nav.trips", label: "Shared trips", icon: "sharedTrips" },
    // Driver
    { path: "/driver/requests", exact: true, labelKey: "driverApp.nav.requests", label: "Ride requests", icon: "requestBoard" },
    { path: "/driver/parcels", exact: true, labelKey: "driverApp.nav.parcelRequests", label: "Parcel requests", icon: "parcelBoard" },
    { path: "/driver/trips/new", exact: true, labelKey: "driverApp.nav.postTrip", label: "Post a trip", icon: "postTrip" },
    { path: "/driver/favorites", exact: true, labelKey: "driverApp.nav.favorites", label: "My favourite drivers", icon: "favorite" },
    { path: "/driver/me", match: /^\/driver\/(me|publish)$/, labelKey: "driverApp.nav.myProfile", label: "My driver profile", icon: "driverProfile" },
    { path: "/driver/reviews", exact: true, labelKey: "driverApp.nav.reviews", label: "Reviews", icon: "reviews" },
];

// Transporter: find a transporter, post a request; then the transporter's pages.
export const TRANSPORTER_NAV = [
    // Find
    { path: "/transporter", exact: true, labelKey: "transporterApp.nav.transporters", label: "Transporters", icon: "transporter" },
    { path: "/transporter/request", exact: true, labelKey: "transporterApp.nav.request", label: "Post a request", icon: "postRequest" },
    { path: "/transporter/my-requests", match: /^\/transporter\/(my-requests|requests\/[^/]+)$/, labelKey: "transporterApp.nav.myRequests", label: "My transport requests", icon: "myRequests" },
    { path: "/transporter/saved", exact: true, labelKey: "transporterApp.nav.saved", label: "Saved transporters", icon: "saved" },
    { path: "/transporter/trips", match: /^\/transporter\/trips(\/(?!new$)[^/]+)?$/, labelKey: "transporterApp.nav.trips", label: "Return trips", icon: "returnTrips" },
    { path: "/transporter/bookings", exact: true, labelKey: "transporterApp.nav.bookings", label: "My bookings", icon: "bookings" },
    // Transporter
    { path: "/transporter/board", exact: true, labelKey: "transporterApp.nav.board", label: "Requests for me", icon: "requestBoard" },
    { path: "/transporter/jobs", exact: true, labelKey: "transporterApp.nav.jobs", label: "My jobs", icon: "jobs" },
    { path: "/transporter/my-trips", match: /^\/transporter\/(my-trips|trips\/new|trips\/[^/]+\/edit)$/, labelKey: "transporterApp.nav.myTrips", label: "My return trips", icon: "postTrip" },
    { path: "/transporter/me", match: /^\/transporter\/(me|publish)$/, labelKey: "transporterApp.nav.me", label: "My transporter profile", icon: "transporterProfile" },
    { path: "/transporter/reviews", exact: true, labelKey: "transporterApp.nav.reviews", label: "Reviews", icon: "reviews" },
];

// Delivery man: find one (list, map), post a delivery; then the delivery man's pages.
export const DELIVERY_NAV = [
    // Find
    { path: "/delivery-man", exact: true, labelKey: "deliveryApp.nav.couriers", label: "Delivery men", icon: "deliveryMan" },
    { path: "/delivery-man/map", exact: true, labelKey: "deliveryApp.nav.map", label: "Map", icon: "map" },
    { path: "/delivery-man/request", exact: true, labelKey: "deliveryApp.nav.request", label: "Post a delivery", icon: "postRequest" },
    { path: "/delivery-man/my-requests", match: /^\/delivery-man\/(my-requests|requests\/[^/]+)$/, labelKey: "deliveryApp.nav.myRequests", label: "My deliveries", icon: "myRequests" },
    { path: "/delivery-man/saved", exact: true, labelKey: "deliveryApp.nav.saved", label: "My delivery men", icon: "saved" },
    // Delivery man
    { path: "/delivery-man/board", exact: true, labelKey: "deliveryApp.nav.board", label: "Requests for me", icon: "requestBoard" },
    { path: "/delivery-man/jobs", exact: true, labelKey: "deliveryApp.nav.jobs", label: "My jobs", icon: "jobs" },
    { path: "/delivery-man/me", match: /^\/delivery-man\/(me|publish)$/, labelKey: "deliveryApp.nav.me", label: "My delivery man profile", icon: "courierProfile" },
    { path: "/delivery-man/reviews", exact: true, labelKey: "deliveryApp.nav.reviews", label: "Reviews", icon: "reviews" },
];

export const COMPANY_NAV = [
    { path: "/services-companies", exact: true, labelKey: "companyApp.nav.companies", label: "Companies", icon: "companies" },
    { path: "/services-companies/map", exact: true, labelKey: "companyApp.nav.map", label: "Map", icon: "map" },
    { path: "/services-companies/saved", exact: true, labelKey: "companyApp.nav.saved", label: "Saved companies", icon: "saved" },
    { path: "/services-companies/me", match: /^\/services-companies\/(me|publish)$/, labelKey: "companyApp.nav.me", label: "My company", icon: "companyProfile" },
];

export const RESTAURANT_NAV = [
    { path: "/restaurants", exact: true, labelKey: "restaurantApp.nav.restaurants", label: "Restaurants", icon: "restaurants" },
    { path: "/restaurants/map", exact: true, labelKey: "restaurantApp.nav.map", label: "Map", icon: "map" },
    { path: "/restaurants/saved", exact: true, labelKey: "restaurantApp.nav.saved", label: "Saved restaurants", icon: "saved" },
    { path: "/restaurants/me", match: /^\/restaurants\/(me|publish|menu)$/, labelKey: "restaurantApp.nav.me", label: "My restaurant", icon: "restaurantProfile" },
    { path: "/restaurants/reviews", exact: true, labelKey: "restaurantApp.nav.reviews", label: "Reviews", icon: "reviews" },
];

export const SERVICE_NAVIGATION = [
    {
        id: "vehicles",
        prefixes: ["/vehicles", "/motos"],
        titleKey: "vehiclesApp.topbar.title",
        title: "Vehicles",
        icon: "browse",
        home: "/vehicles",
        nav: VEHICLE_NAV,
        descriptionPath: "/vehicles/description",
        // Pages of the profile menu for this service.
        menu: {
            profile: "/vehicles/profile",
            publication: "/vehicles/mine",
            saved: "/vehicles/saved",
            alert: "/vehicles/alerts",
        },
    },
    {
        id: "driver",
        prefixes: ["/driver"],
        titleKey: "driverApp.topbar.title",
        title: "Taxi Driver",
        icon: "taxi",
        home: "/driver",
        nav: DRIVER_NAV,
        descriptionPath: "",
        menu: {
            profile: "/driver/me",
            publication: "/driver/publications",
            saved: null,
            alert: null,
        },
    },
    {
        id: "transporter",
        prefixes: ["/transporter"],
        titleKey: "transporterApp.topbar.title",
        title: "Transporter",
        icon: "transporter",
        home: "/transporter",
        nav: TRANSPORTER_NAV,
        descriptionPath: "",
        menu: {
            profile: "/transporter/me",
            publication: "/transporter/my-requests",
            saved: "/transporter/saved",
            alert: null,
        },
    },
    {
        id: "delivery-man",
        prefixes: ["/delivery-man"],
        titleKey: "deliveryApp.topbar.title",
        title: "Delivery man",
        icon: "deliveryMan",
        home: "/delivery-man",
        nav: DELIVERY_NAV,
        descriptionPath: "",
        menu: {
            profile: "/delivery-man/me",
            publication: "/delivery-man/my-requests",
            saved: "/delivery-man/saved",
            alert: null,
        },
    },
    {
        id: "services-companies",
        prefixes: ["/services-companies"],
        titleKey: "companyApp.topbar.title",
        title: "Services & Companies",
        icon: "companies",
        home: "/services-companies",
        nav: COMPANY_NAV,
        descriptionPath: "",
        menu: {
            profile: "/services-companies/me",
            publication: "/services-companies/me",
            saved: "/services-companies/saved",
            alert: null,
        },
    },
    {
        id: "restaurants",
        prefixes: ["/restaurants"],
        titleKey: "restaurantApp.topbar.title",
        title: "Snacks & Restaurants",
        icon: "restaurants",
        home: "/restaurants",
        nav: RESTAURANT_NAV,
        descriptionPath: "",
        menu: {
            profile: "/restaurants/me",
            publication: "/restaurants/menu",
            saved: "/restaurants/saved",
            alert: null,
        },
    },
    {
        id: "workers",
        prefixes: ["/daily-worker"],
        titleKey: "workersApp.topbar.title",
        title: "Daily worker",
        icon: "worker",
        home: "/daily-worker",
        nav: WORKER_NAV,
        // No "Description" entry in the Daily worker sidebar (see App.jsx serviceSidebarConfig).
        descriptionPath: "",
        // No saved workers or alerts yet: those entries are hidden (null).
        menu: {
            profile: "/daily-worker/me",
            publication: "/daily-worker/publications",
            saved: null,
            alert: null,
        },
    },
];

// Main service (dashboard pages: Overview, About ..., Settings, Notifications,
// Feedback, My account): the profile menu of the top bar shows global entries
// instead of the real estate pages.
export const MAIN_MENU = [
    { path: "/account", labelKey: "topbar.myAccount", label: "My account", icon: "account" },
    { path: "/notificationpage", labelKey: "topbar.notification", label: "Notification", icon: "notifications" },
    { path: "/account?tab=reviews", labelKey: "topbar.myReviews", label: "My reviews", icon: "reviews" },
    { path: "/feedback", labelKey: "topbar.feedback", label: "Feedback", icon: "feedback" },
    { path: "/setting", labelKey: "topbar.settings", label: "Settings", icon: "settings" },
    { path: "/about-services/account", labelKey: "topbar.help", label: "Help: top bar & account", icon: "help" },
];

/** Service of a path, or null (real estate pages and shared pages). */
export const serviceForPath = (pathname) =>
    SERVICE_NAVIGATION.find((service) => service.prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) || null;

/** Pages of the main service: they show MAIN_MENU in the top bar. */
export const isMainServicePath = (pathname) => isDashboardPath(pathname);
