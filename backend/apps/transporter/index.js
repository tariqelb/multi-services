// backend/apps/transporter/index.js
//
// Transporter service: people with a vehicle (tricycle ... big truck) publish
// a profile (vehicle, kg, where they work, what they move, helpers); clients
// browse them or post a request (from -> to, what, when), transporters answer
// with their price, the client accepts one and follows the job. API under
// /api/transporter.

import router from "./routes/index.js";
import { startTransportJobs } from "./jobs/transportJobs.js";
import { registerService } from "../main/services/serviceRegistry.js";
import { transporterShare } from "./services/shareAdapter.js";
import { getUserDetailStats, getUserListStats, getUserReviews, onUserDeleted, userActivity, userListDefaults } from "./services/userHooks.js";
import { transporterReviewAdapter } from "./services/reviewAdapter.js";

registerService("transporter", { userListDefaults, userActivity, getUserListStats, getUserDetailStats, onUserDeleted, getUserReviews, reviews: transporterReviewAdapter, share: transporterShare });

export default {
    name: "transporter",
    basePath: "/api/transporter",
    router,
    startJobs({ io } = {}) {
        startTransportJobs(io);
    },
};
