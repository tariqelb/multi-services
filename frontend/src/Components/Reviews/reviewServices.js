// src/Components/Reviews/reviewServices.js
//
// The shared reviews (one system for every service, /api/reviews/:service):
// what the pages of each service need to know.
//   path        the Reviews page of the service
//   linkOf      public page of a ranked provider ({ id, profileId })
//   dealWord    what a client did ("rent", "sale", "job", "ride"...)

export const REVIEW_SERVICES = {
    property: {
        path: "/reviews",
        color: "#2563EB",
        linkOf: (user) => `/profile/${user.id}?tab=reviews`,
    },
    vehicles: {
        path: "/vehicles/reviews",
        color: "#EA580C",
        linkOf: (user) => `/vehicles/profile/${user.id}?tab=reviews`,
    },
    workers: {
        path: "/daily-worker/reviews",
        color: "#16A34A",
        linkOf: (user) => (user.profileId ? `/daily-worker/${user.profileId}?tab=reviews` : null),
    },
    driver: {
        path: "/driver/reviews",
        color: "#CA8A04",
        linkOf: (user) => (user.profileId ? `/driver/${user.profileId}` : null),
    },
    transporter: {
        path: "/transporter/reviews",
        color: "#0891B2",
        linkOf: (user) => (user.profileId ? `/transporter/${user.profileId}` : null),
    },
    courier: {
        path: "/delivery-man/reviews",
        color: "#DB2777",
        linkOf: (user) => (user.profileId ? `/delivery-man/${user.profileId}` : null),
    },
    restaurant: {
        path: "/restaurants/reviews",
        color: "#DC2626",
        linkOf: (user) => (user.profileId ? `/restaurants/${user.profileId}?tab=reviews` : null),
    },
};

/** Default English texts of each service (translated under reviews.services.<service>.*). */
export const SERVICE_TEXTS = {
    property: {
        title: "Property reviews",
        subtitle: "Owners and agencies rated by the people who rented or bought from them.",
        best: "Best publishers",
        provider: "As a publisher",
        search: "Find a publisher",
        ranked: "{{count}} rated publishers, best first",
    },
    vehicles: {
        title: "Vehicle reviews",
        subtitle: "Sellers, renters and dealers rated by their clients.",
        best: "Best sellers and renters",
        provider: "As a seller or renter",
        search: "Find a seller",
        ranked: "{{count}} rated sellers, best first",
    },
    workers: {
        title: "Daily worker reviews",
        subtitle: "Workers rated by the clients they worked for.",
        best: "Best workers",
        provider: "As a worker",
        search: "Find a worker",
        ranked: "{{count}} rated workers, best first",
    },
    driver: {
        title: "Taxi reviews",
        subtitle: "Taxi drivers rated by their clients after each ride. Choose a driver you can trust.",
        best: "Best taxi drivers",
        provider: "As a taxi driver",
        search: "Find a taxi driver",
        ranked: "{{count}} rated taxi drivers, best first",
    },
    transporter: {
        title: "Transporter reviews",
        subtitle: "Transporters rated by their clients after each job. Choose a transporter you can trust.",
        best: "Best transporters",
        provider: "As a transporter",
        search: "Find a transporter",
        ranked: "{{count}} rated transporters, best first",
    },
    courier: {
        title: "Delivery man reviews",
        subtitle: "Delivery men rated by their clients after each delivery. Choose one you can trust.",
        best: "Best delivery men",
        provider: "As a delivery man",
        search: "Find a delivery man",
        ranked: "{{count}} rated delivery men, best first",
    },
    restaurant: {
        title: "Restaurant reviews",
        subtitle: "Snacks and restaurants rated by clients whose order they confirmed. Find where to eat well.",
        best: "Best restaurants",
        provider: "As a restaurant",
        search: "Find a restaurant",
        ranked: "{{count}} rated restaurants, best first",
    },
};

export const serviceText = (t, service, key, options) => t(`reviews.services.${service}.${key}`, { defaultValue: SERVICE_TEXTS[service]?.[key] || key, ...options });

/** English names of the details a client rates (reviews.criteria.<key>). */
export const CRITERIA_LABELS = {
    communication: "Communication",
    accuracy: "As described",
    value: "Value for money",
    reliability: "Reliability",
    quality: "Quality of the work",
    punctuality: "Punctuality",
    driving: "Driving",
    cleanliness: "Cleanliness",
    care: "Care of the goods",
    food: "Food",
    service: "Service",
};

export const criteriaLabel = (t, key) => t(`reviews.criteria.${key}`, CRITERIA_LABELS[key] || key);

/** What was rated: "Ride", "Trip", "Transport", "Job", "Rent", "Sale"... */
export const SUBJECT_LABELS = { ride: "Ride", trip: "Shared trip", transport: "Transport", job: "Job", deal: "Deal", rent: "Rent", sale: "Sale", visit: "Order" };
export const subjectLabel = (t, type) => t(`reviews.subjects.${type}`, SUBJECT_LABELS[type] || type);

export const langOf = (i18n) => (String(i18n.language || "en").startsWith("ar") ? "ar" : String(i18n.language || "en").startsWith("fr") ? "fr" : "en");

export const formatDay = (value, lang) =>
    value ? new Date(value).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export const personName = (person) => [person?.firstName, person?.lastName].filter(Boolean).join(" ") || "—";
