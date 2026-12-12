// backend/apps/workers/index.js
//
// Daily worker service ("Find a worker"): artisans and day workers publish one
// profile with up to 5 trade offers (price per day or per task, deposit...).
// API under /api/workers.

import router from "./routes/index.js";
import { startJobRequestJobs } from "./jobs/jobRequestJobs.js";
import { startExternalListingsCollectionJob } from "./jobs/externalProfilesCollectionJob.js";
import { startExternalListingsAvailabilityJob } from "./jobs/externalProfilesAvailabilityJob.js";
import { registerService } from "../main/services/serviceRegistry.js";
import { workerShare } from "./services/shareAdapter.js";
import { getUserDetailStats, getUserListStats, getUserReviews, onUserDeleted, userActivity, userListDefaults } from "./services/userHooks.js";
import { workerReviewAdapter } from "./services/reviewAdapter.js";

registerService("workers", { userListDefaults, userActivity, getUserListStats, getUserDetailStats, onUserDeleted, getUserReviews, reviews: workerReviewAdapter, share: workerShare });

export default {
    name: "workers",
    basePath: "/api/workers",
    router,
    startJobs({ io } = {}) {
        startJobRequestJobs(io);

        // External profiles (Mo9ef, Khadamat Services, 7rafti...): nightly collection and weekly check, off by default.
        if (process.env.WORKER_EXTERNAL_PROFILES_NIGHTLY_COLLECT === "true") {
            startExternalListingsCollectionJob();
        }
        if (process.env.WORKER_EXTERNAL_PROFILES_WEEKLY_CHECK === "true") {
            startExternalListingsAvailabilityJob();
        }
    },
};
