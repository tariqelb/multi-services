// backend/apps/restaurant/utils/restaurantOptions.js
// Choices of the Snacks & Restaurants service (the frontend shows them translated).

export { CONTACT_CHANNELS, SOCIAL_NETWORKS, WEEK_DAYS } from "../../main/utils/businessPage.js";

export const RESTAURANT_KINDS = ["snack", "restaurant", "cafe", "pastry", "foodTruck", "caterer"];

export const CUISINES = [
    "moroccan",
    "fastFood",
    "pizza",
    "tacos",
    "burgers",
    "sandwiches",
    "shawarma",
    "grill",
    "fish",
    "sushi",
    "asian",
    "italian",
    "breakfast",
    "pastry",
    "juice",
    "healthy",
    "other",
];

// How clients eat: on site, take away, delivered by the restaurant.
export const SERVICE_MODES = ["dineIn", "takeaway", "delivery"];
export const PAYMENTS = ["cash", "card"];
export const PROFILE_STATUSES = ["active", "hidden", "blocked"];

export const LIMITS = {
    maxImages: 8, // photos of the place
    maxCuisines: 4,
    maxCategories: 20, // menu sections
    maxDishes: 200, // in the whole menu
    maxSizes: 4, // sizes / variants of a dish (Small, Large...)
    descriptionMax: 2000,
    maxPrice: 100000,
    contactDays: 30, // a client who contacted can be marked "served" during 30 days
    recentClients: 100,
};
