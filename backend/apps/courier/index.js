// backend/apps/courier/index.js
//
// Delivery man service: people on foot, by bike, scooter, motorbike, car or
// small van publish a profile (city, hours, vehicle, max kg, prices per km);
// clients find them (list, map) or post a delivery request (pickup -> drop-off,
// what, "buy for me", cash to collect); delivery men answer with their price,
// the client accepts one and follows the delivery until the code is given.
// API under /api/courier.

import router from "./routes/index.js";
import { startDeliveryJobs } from "./jobs/deliveryJobs.js";
import { registerService } from "../main/services/serviceRegistry.js";
import { courierShare } from "./services/shareAdapter.js";
import { getUserDetailStats, getUserListStats, getUserReviews, onUserDeleted, userActivity, userListDefaults } from "./services/userHooks.js";
import { courierReviewAdapter } from "./services/reviewAdapter.js";

registerService("courier", { userListDefaults, userActivity, getUserListStats, getUserDetailStats, onUserDeleted, getUserReviews, reviews: courierReviewAdapter, share: courierShare });

export default {
    name: "courier",
    basePath: "/api/courier",
    router,
    startJobs({ io } = {}) {
        startDeliveryJobs(io);
    },
};
