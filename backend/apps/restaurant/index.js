// backend/apps/restaurant/index.js
//
// Snacks & Restaurants: a snack, restaurant, café or pastry shop publishes
// its page (menu with prices and photos, address on the map, hours, the
// contacts it chooses to show, social media, portfolio). Clients search by
// name or by dish, on the list or on the map, and contact it directly
// (orders are made outside the app). The restaurant confirms "Served" for a
// client who contacted it; then the client can rate it. API under /api/restaurant.

import router from "./routes/index.js";
import { registerService } from "../main/services/serviceRegistry.js";
import { restaurantShare } from "./services/shareAdapter.js";
import { getUserDetailStats, getUserListStats, getUserReviews, onUserDeleted, userActivity, userListDefaults } from "./services/userHooks.js";
import { restaurantReviewAdapter } from "./services/reviewAdapter.js";

registerService("restaurant", { userListDefaults, userActivity, getUserListStats, getUserDetailStats, onUserDeleted, getUserReviews, reviews: restaurantReviewAdapter, share: restaurantShare });

export default {
    name: "restaurant",
    basePath: "/api/restaurant",
    router,
    startJobs() {}, // no scheduled jobs
};
