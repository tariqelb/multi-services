// src/Components/Admin/adminSections.js
//
// The admin panel: groups (Account, Property, Vehicles, other services) and
// their pages. Each page is one access section; the backend has the same list
// (backend/apps/main/services/adminAccess.js).
//
// Roles: client (no admin panel), member (sections given by an admin, each
// "read" or "write"), admin (everything). /auth/me returns
// user.adminAccess = { users: "write", vehiclePublications: "read", ... }.

import { useRouteLoaderData } from "react-router-dom";

export const ADMIN_GROUPS = [
    {
        id: "account",
        labelKey: "adminPanel.groups.account",
        label: "Account",
        icon: "account",
        items: [
            { section: "users", path: "/admin/users", labelKey: "adminPanel.items.users", label: "Users", icon: "users" },
            { section: "visits", path: "/admin/visits", labelKey: "adminPanel.items.visits", label: "Visits", icon: "visits" },
            // Feedback and reports about the whole application (was in Property).
            { section: "feedback", path: "/admin/feedback", labelKey: "sidebar.feedbackReviews", label: "Feedback Reviews", icon: "feedback" },
            // The shared reviews of every service (reported, hidden).
            { section: "reviewsModeration", path: "/admin/reviews", labelKey: "reviews.admin.navItem", label: "Reviews", icon: "reviews" },
            { section: "roles", path: "/admin/roles", labelKey: "adminPanel.items.roles", label: "Roles & access", icon: "roles", adminOnly: true },
        ],
    },
    {
        id: "property",
        labelKey: "adminPanel.groups.property",
        label: "Property",
        icon: "property",
        items: [
            { section: "propertyStatistics", path: "/dashboard", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "externalListings", path: "/addexternalListings", labelKey: "sidebar.addExternalListing", label: "Add External listing", icon: "externalListings" },
            { section: "knowledge", path: "/admin/knowledge", labelKey: "sidebar.knowledgeManagement", label: "Knowledge Management", icon: "knowledge" },
            { section: "propertyPublications", path: "/admin/publications", labelKey: "sidebar.publicationReviews", label: "Publication Reviews", icon: "publications" },
            { section: "propertyPublications", path: "/admin/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
            { section: "propertyRequests", path: "/admin/property/requests", labelKey: "requests.admin.navItem", label: "Requests", icon: "requests" },
        ],
    },
    {
        id: "vehicles",
        labelKey: "adminPanel.groups.vehicles",
        label: "Vehicles",
        icon: "vehicles",
        items: [
            { section: "vehicleStatistics", path: "/admin/vehicles/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "vehiclePublications", path: "/admin/vehicles/publications", labelKey: "sidebar.publicationReviews", label: "Publication Reviews", icon: "publications" },
            { section: "vehiclePublications", path: "/admin/vehicles/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
            { section: "vehicleRequests", path: "/admin/vehicles/requests", labelKey: "requests.admin.navItem", label: "Requests", icon: "requests" },
            { section: "vehicleExternalListings", path: "/admin/vehicles/external-listings", labelKey: "vehicleExternal.admin.navItem", label: "External listings", icon: "externalListings" },
        ],
    },
    {
        id: "dailyWorker",
        labelKey: "adminPanel.groups.dailyWorker",
        label: "Daily Worker",
        icon: "dailyWorker",
        items: [
            { section: "workerStatistics", path: "/admin/daily-worker/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "workerPublications", path: "/admin/daily-worker/publications", labelKey: "sidebar.publicationReviews", label: "Publication Reviews", icon: "publications" },
            { section: "workerPublications", path: "/admin/daily-worker/jobs", labelKey: "workersApp.admin.jobsNav", label: "Job requests", icon: "requests" },
            { section: "workerPublications", path: "/admin/daily-worker/materials", labelKey: "workersApp.admin.materialsNav", label: "Material market", icon: "materials" },
            { section: "workerPublications", path: "/admin/daily-worker/wanted", labelKey: "workersApp.admin.wantedNav", label: "Wanted ads", icon: "wanted" },
            { section: "workerPublications", path: "/admin/daily-worker/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
            { section: "workerExternalProfiles", path: "/admin/daily-worker/external-profiles", labelKey: "workerExternal.admin.navItem", label: "External profiles", icon: "externalListings" },
        ],
    },
    {
        id: "driver",
        labelKey: "adminPanel.groups.driver",
        label: "Taxi Driver",
        icon: "driver",
        items: [
            { section: "taxiStatistics", path: "/admin/driver/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "taxiModeration", path: "/admin/driver/moderation", labelKey: "taxiAdmin.navItem", label: "Reports & blocking", icon: "moderation" },
            { section: "taxiModeration", path: "/admin/driver/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
        ],
    },
    {
        id: "transporter",
        labelKey: "adminPanel.groups.transporter",
        label: "Transporter",
        icon: "transporter",
        items: [
            { section: "transporterStatistics", path: "/admin/transporter/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "transporterModeration", path: "/admin/transporter/moderation", labelKey: "transporterAdmin.navItem", label: "Transporters & requests", icon: "moderation" },
            { section: "transporterModeration", path: "/admin/transporter/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
        ],
    },
    // Other services: no admin pages yet.
    {
        id: "deliveryMan",
        labelKey: "adminPanel.groups.deliveryMan",
        label: "Delivery Man",
        icon: "deliveryMan",
        items: [
            { section: "courierStatistics", path: "/admin/delivery-man/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "courierModeration", path: "/admin/delivery-man/moderation", labelKey: "deliveryAdmin.navItem", label: "Delivery men & requests", icon: "moderation" },
            { section: "courierModeration", path: "/admin/delivery-man/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
        ],
    },
    {
        id: "servicesCompanies",
        labelKey: "adminPanel.groups.servicesCompanies",
        label: "Services & Companies",
        icon: "servicesCompanies",
        items: [
            { section: "companyStatistics", path: "/admin/services-companies/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "companyModeration", path: "/admin/services-companies/moderation", labelKey: "companyAdmin.navItem", label: "Companies & verification", icon: "moderation" },
            { section: "companyModeration", path: "/admin/services-companies/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
        ],
    },
    {
        id: "restaurants",
        labelKey: "adminPanel.groups.restaurants",
        label: "Snacks & Restaurants",
        icon: "restaurants",
        items: [
            { section: "restaurantStatistics", path: "/admin/restaurants/statistics", labelKey: "sidebar.statistics", label: "Statistics", icon: "statistics" },
            { section: "restaurantModeration", path: "/admin/restaurants/moderation", labelKey: "restaurantAdmin.navItem", label: "Restaurants", icon: "moderation" },
            { section: "restaurantModeration", path: "/admin/restaurants/portfolio", labelKey: "portfolioReview.navItem", label: "Portfolio Reviews", icon: "portfolio" },
        ],
    },
];

export const ADMIN_ITEMS = ADMIN_GROUPS.flatMap((group) => group.items.map((item) => ({ ...item, group: group.id })));

/** Sections a member can be given (not "Roles & access"). */
export const GRANTABLE_ITEMS = ADMIN_ITEMS.filter((item) => !item.adminOnly);

const matches = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

/** True on an admin panel page (the admin sidebar replaces the service sidebar). */
export const isAdminPath = (pathname) => pathname === "/admin" || ADMIN_ITEMS.some((item) => matches(pathname, item.path));

/** The admin item of a path (for the active state and access checks). */
export const adminItemForPath = (pathname) =>
    [...ADMIN_ITEMS].sort((a, b) => b.path.length - a.path.length).find((item) => matches(pathname, item.path)) || null;

/** Access of a user: role + level per section ("read" / "write"). */
export function accessOf(user) {
    const role = String(user?.role || "").toLowerCase();
    const sections = role === "admin"
        ? Object.fromEntries(ADMIN_ITEMS.map((item) => [item.section, "write"]))
        : role === "member"
          ? { ...(user?.adminAccess || {}) }
          : {};
    delete sections.roles;
    if (role === "admin") sections.roles = "write";

    return {
        role,
        isAdmin: role === "admin",
        sections,
        level: (section) => sections[section] || null,
        can: (section, level = "read") => Boolean(sections[section]) && (level === "read" || sections[section] === "write"),
        hasPanel: Object.keys(sections).length > 0,
        firstPath: ADMIN_ITEMS.find((item) => sections[item.section])?.path || null,
    };
}

/** Access of the logged-in user (from the layout loader: /auth/me). */
export function useAdminAccess() {
    const user = useRouteLoaderData("dashboard-layout");
    return accessOf(user);
}
