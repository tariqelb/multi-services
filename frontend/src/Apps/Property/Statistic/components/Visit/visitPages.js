// src/Apps/Property/Statistic/components/Visit/visitPages.js
//
// Admin › Visits: the services of the platform (same ids as the backend,
// backend/apps/main/utils/visitServices.js) and a readable name for each page
// ("/driver/rides/665..." -> "Taxi Driver · Ride").

export const VISIT_SERVICES = [
    { id: "property", label: "Property", color: "#2563EB" },
    { id: "vehicles", label: "Vehicles", color: "#0F766E" },
    { id: "dailyWorker", label: "Daily Worker", color: "#EA580C" },
    { id: "taxiDriver", label: "Taxi Driver", color: "#CA8A04" },
    { id: "transporter", label: "Transporter", color: "#0891B2" },
    { id: "deliveryMan", label: "Delivery Man", color: "#DB2777" },
    { id: "servicesCompanies", label: "Services & Companies", color: "#7C3AED" },
    { id: "dashboard", label: "Dashboard & account", color: "#475569" },
    { id: "admin", label: "Admin", color: "#111827" },
    { id: "info", label: "About, contact, legal", color: "#64748B" },
    { id: "auth", label: "Log in & sign up", color: "#94A3B8" },
    { id: "other", label: "Other", color: "#CBD5E1" },
];

const serviceOfId = new Map(VISIT_SERVICES.map((service) => [service.id, service]));
export const visitService = (id) => serviceOfId.get(id) || serviceOfId.get("other");

// [pattern, service, page key, English name]. First match wins: fixed paths before ":id".
const ID = "[^/]+";
const PAGES = [
    ["/", "dashboard", "overview", "Overview"],
    ["/account", "dashboard", "myAccount", "My account"],
    [`/about-services/${ID}`, "dashboard", "aboutService", "About a service"],
    ["/setting", "dashboard", "settings", "Settings"],
    ["/notificationpage", "dashboard", "notifications", "Notifications"],
    ["/feedback", "dashboard", "feedback", "Feedback"],
    ["/profile(/.*)?", "dashboard", "profile", "Profile"],
    // Property
    ["/properties", "property", "properties", "Properties"],
    ["/properties/publish", "property", "publishProperty", "Publish a property"],
    [`/properties/${ID}/edit`, "property", "editProperty", "Edit a property"],
    [`/(properties|property)/${ID}`, "property", "property", "A property"],
    ["/furnishedproperties", "property", "furnished", "Furnished rentals"],
    [`/furnishedproperties/${ID}`, "property", "furnishedItem", "A furnished rental"],
    ["/establishments", "property", "establishments", "Establishments"],
    ["/establishments/publish", "property", "publishEstablishment", "Publish an establishment"],
    [`/establishments/${ID}(/edit)?`, "property", "establishment", "An establishment"],
    ["/roommates", "property", "roommates", "Roommates"],
    [`/roommates/.+`, "property", "roommate", "A roommate"],
    ["/findbymap", "property", "propertyMap", "Property map"],
    ["/search", "property", "search", "Search"],
    ["/reviews", "property", "propertyReviews", "Reviews"],
    ["/requests/new", "property", "postRequest", "Post a request"],
    ["/requests/board", "property", "requestsBoard", "Requests board"],
    [`/requests/${ID}`, "property", "request", "A request"],
    ["/mypublication", "property", "myPublications", "My publications"],
    ["/saved", "property", "saved", "Saved"],
    ["/alert", "property", "alerts", "Alerts"],
    ["/externalListings", "property", "externalListings", "Other websites"],
    ["/knowledge(/.*)?", "property", "knowledge", "Knowledge Center"],
    // Vehicles
    ["/vehicles", "vehicles", "vehicles", "Vehicles"],
    ["/motos", "vehicles", "motos", "Motos & bikes"],
    ["/vehicles/map", "vehicles", "vehiclesMap", "Vehicles map"],
    ["/vehicles/search", "vehicles", "vehiclesSearch", "Search"],
    ["/(vehicles|motos)/publish", "vehicles", "publishVehicle", "Publish a vehicle"],
    ["/vehicles/parts(/.*)?", "vehicles", "parts", "Spare parts"],
    ["/vehicles/reviews", "vehicles", "vehicleReviews", "Reviews"],
    ["/vehicles/requests(/.*)?", "vehicles", "vehicleRequests", "Requests"],
    ["/vehicles/external(/.*)?", "vehicles", "vehicleExternal", "Other websites"],
    ["/vehicles/(mine|saved|alerts|profile)", "vehicles", "vehicleMine", "My space"],
    ["/vehicles/profile/.+", "vehicles", "vehicleSeller", "A seller"],
    ["/vehicles/admin(/.*)?", "admin", "admin", "Admin"],
    ["/vehicles/description", "vehicles", "vehiclesDescription", "Presentation"],
    [`/vehicles/${ID}(/edit)?`, "vehicles", "vehicle", "A vehicle"],
    // Daily worker
    ["/daily-worker", "dailyWorker", "workers", "Find a worker"],
    ["/daily-worker/search", "dailyWorker", "workerSearch", "Search"],
    ["/daily-worker/map", "dailyWorker", "workersMap", "Workers map"],
    ["/daily-worker/external", "dailyWorker", "workerExternal", "Other websites"],
    ["/daily-worker/publish", "dailyWorker", "publishWorker", "Publish my profile"],
    ["/daily-worker/(me|publications)", "dailyWorker", "workerMine", "My worker profile"],
    ["/daily-worker/reviews", "dailyWorker", "workerReviews", "Reviews"],
    ["/daily-worker/saved", "dailyWorker", "savedWorkers", "Saved profiles"],
    ["/daily-worker/description", "dailyWorker", "workerDescription", "Presentation"],
    ["/daily-worker/user/.+", "dailyWorker", "worker", "A worker"],
    ["/daily-worker/jobs(/.*)?", "dailyWorker", "jobs", "Jobs"],
    ["/daily-worker/materials(/.*)?", "dailyWorker", "materials", "Material market"],
    [`/daily-worker/${ID}`, "dailyWorker", "worker", "A worker"],
    // Taxi driver
    ["/driver", "taxiDriver", "taxiDrivers", "Taxi drivers"],
    ["/driver/map", "taxiDriver", "taxiMap", "Taxis on the map"],
    ["/driver/request", "taxiDriver", "askTaxi", "Ask for a taxi"],
    ["/driver/parcel", "taxiDriver", "sendParcel", "Send a parcel"],
    ["/driver/rides", "taxiDriver", "myRides", "My rides"],
    [`/driver/rides/${ID}`, "taxiDriver", "ride", "A ride"],
    ["/driver/requests", "taxiDriver", "rideRequests", "Ride requests (drivers)"],
    ["/driver/parcels", "taxiDriver", "parcelRequests", "Parcel requests (drivers)"],
    ["/driver/favorites", "taxiDriver", "favoriteDrivers", "Favourite drivers"],
    ["/driver/trips", "taxiDriver", "trips", "Shared trips"],
    ["/driver/trips/new", "taxiDriver", "postTrip", "Post a trip"],
    [`/driver/trips/${ID}(/edit)?`, "taxiDriver", "trip", "A shared trip"],
    ["/driver/(me|publish|publications)", "taxiDriver", "driverMine", "My driver profile"],
    ["/driver/reviews", "taxiDriver", "taxiReviews", "Reviews"],
    ["/driver/description", "taxiDriver", "taxiDescription", "Presentation"],
    [`/driver/${ID}`, "taxiDriver", "taxiDriver", "A taxi driver"],
    // Transporter
    ["/transporter", "transporter", "transporters", "Transporters"],
    ["/transporter/request", "transporter", "transporterRequest", "Post a transport request"],
    ["/transporter/my-requests", "transporter", "myTransportRequests", "My transport requests"],
    [`/transporter/requests/${ID}`, "transporter", "transportRequest", "A transport request"],
    ["/transporter/saved", "transporter", "savedTransporters", "Saved transporters"],
    ["/transporter/board", "transporter", "transporterBoard", "Requests for me (transporters)"],
    ["/transporter/jobs", "transporter", "transporterJobs", "My jobs (transporters)"],
    ["/transporter/(me|publish)", "transporter", "transporterMine", "My transporter profile"],
    ["/transporter/reviews", "transporter", "transporterReviews", "Reviews"],
    ["/transporter/trips", "transporter", "transportTrips", "Return trips"],
    ["/transporter/trips/new", "transporter", "transportTripNew", "Post a return trip"],
    [`/transporter/trips/${ID}/edit`, "transporter", "transportTripNew", "Post a return trip"],
    [`/transporter/trips/${ID}`, "transporter", "transportTrip", "A return trip"],
    ["/transporter/my-trips", "transporter", "myTransportTrips", "My return trips (transporters)"],
    ["/transporter/bookings", "transporter", "tripBookings", "My bookings on return trips"],
    ["/transporter/description", "transporter", "transporter", "Presentation"],
    [`/transporter/${ID}`, "transporter", "transporterProfile", "A transporter"],
    // Coming soon
    ["/delivery-man", "deliveryMan", "couriers", "Delivery men"],
    ["/delivery-man/map", "deliveryMan", "couriersMap", "Delivery men on the map"],
    ["/delivery-man/request", "deliveryMan", "deliveryRequest", "Post a delivery"],
    ["/delivery-man/my-requests", "deliveryMan", "myDeliveries", "My deliveries"],
    [`/delivery-man/requests/${ID}`, "deliveryMan", "delivery", "A delivery"],
    ["/delivery-man/saved", "deliveryMan", "savedCouriers", "My delivery men"],
    ["/delivery-man/board", "deliveryMan", "courierBoard", "Requests for me (delivery men)"],
    ["/delivery-man/jobs", "deliveryMan", "courierJobs", "My jobs (delivery men)"],
    ["/delivery-man/(me|publish)", "deliveryMan", "courierMine", "My delivery man profile"],
    ["/delivery-man/reviews", "deliveryMan", "courierReviews", "Reviews"],
    ["/delivery-man/description", "deliveryMan", "deliveryMan", "Presentation"],
    [`/delivery-man/${ID}`, "deliveryMan", "courierProfile", "A delivery man"],
    ["/services-companies(/.*)?", "servicesCompanies", "servicesCompanies", "Presentation"],
    // Info and log in
    ["/about", "info", "about", "About"],
    ["/contact", "info", "contact", "Contact"],
    ["/privacy", "info", "privacy", "Privacy"],
    ["/terms", "info", "terms", "Terms"],
    ["/(login|signin|forgot-password|reset-password)(/.*)?", "auth", "login", "Log in / sign up"],
    ["/(admin|dashboard|addexternalListings)(/.*)?", "admin", "admin", "Admin"],
].map(([pattern, service, key, name]) => ({ regex: new RegExp(`^${pattern}/?$`, "i"), service, key, name }));

/** { service, name } of a path ("?query" ignored). */
export function describePage(path = "", t) {
    const clean = String(path || "").split(/[?#]/)[0] || "/";
    const found = PAGES.find((page) => page.regex.test(clean));
    const service = visitService(found?.service || "other");
    const serviceName = t(`visitsSection.services.${service.id}`, service.label);
    if (!found) return { service, serviceName, name: clean };
    return { service, serviceName, name: t(`visitsSection.pages.${found.key}`, found.name) };
}
