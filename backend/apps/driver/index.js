// backend/apps/driver/index.js
//
// Driver service (taxi, like inDrive for taxi drivers): drivers publish a
// profile; clients ask for a taxi (pickup and destination, never the price),
// drivers answer with their price, the client accepts one. Drivers can also
// post shared city to city trips that clients join. API under /api/driver.

import router from "./routes/index.js";
import { startRideJobs } from "./jobs/rideJobs.js";
import { registerService } from "../main/services/serviceRegistry.js";
import { driverShare } from "./services/shareAdapter.js";
import { getUserDetailStats, getUserListStats, getUserReviews, onUserDeleted, userActivity, userListDefaults } from "./services/userHooks.js";
import { driverReviewAdapter } from "./services/reviewAdapter.js";

registerService("driver", { userListDefaults, userActivity, getUserListStats, getUserDetailStats, onUserDeleted, getUserReviews, reviews: driverReviewAdapter, share: driverShare });

export default {
    name: "driver",
    basePath: "/api/driver",
    router,
    startJobs({ io } = {}) {
        startRideJobs(io);
    },
};
