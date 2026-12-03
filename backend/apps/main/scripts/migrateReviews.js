// backend/apps/main/scripts/migrateReviews.js
//
// Old per-service reviews -> the shared reviews (user_reviews).
// Safe to run again (each old review is copied once). Old collections stay.
//
//   npm run migrate:reviews

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

async function run() {
    try {
        const { default: connectDB } = await import("../../../config/db.js");
        const { default: mongoose } = await import("mongoose");
        const { default: UserReview } = await import("../models/UserReview.js");
        const { migrateLegacyReviews } = await import("../services/reviews/reviewMigration.js");
        await connectDB();
        await UserReview.init();
        const result = await migrateLegacyReviews(mongoose.connection.db);
        console.table(result);
        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error("Review migration failed:", error);
        process.exit(1);
    }
}

run();
