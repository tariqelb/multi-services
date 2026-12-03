// backend/apps/main/index.js
//
// Main service: accounts, settings, notifications and the shared reviews,
// used by every service.

import mongoose from "mongoose";

import router from "./routes/index.js";
import UserReview from "./models/UserReview.js";
import { migrateLegacyReviews } from "./services/reviews/reviewMigration.js";

export default {
    name: "main",
    basePath: "/api",
    router,
    startJobs() {
        // Account deletion runs as a script (npm run job:account-deletion).
        // Requests jobs run in each service (property/, vehicles/).

        // Old per-service reviews -> shared reviews (once; safe to run again).
        if (process.env.REVIEWS_AUTO_MIGRATE !== "false") {
            Promise.resolve()
                .then(() => UserReview.init())
                .then(() => mongoose.connection.db && migrateLegacyReviews(mongoose.connection.db))
                .catch((error) => console.error("[Reviews] Migration error:", error?.message || error));
        }
    },
};
