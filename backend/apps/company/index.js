// backend/apps/company/index.js
//
// Services & Companies: companies and agencies publish their page (logo,
// cover, description, services with an optional price, addresses that can be
// put on the map, opening hours, portfolio of their work, the contacts they
// choose to show, social media, an optional "Verified business" badge).
// Clients search them by name or service, on the list or on the map, and
// contact them. API under /api/company.

import router from "./routes/index.js";
import { registerService } from "../main/services/serviceRegistry.js";
import { companyShare } from "./services/shareAdapter.js";
import { getUserDetailStats, getUserListStats, onUserDeleted, userActivity, userListDefaults } from "./services/userHooks.js";

registerService("company", { userListDefaults, userActivity, getUserListStats, getUserDetailStats, onUserDeleted, share: companyShare });

export default {
    name: "company",
    basePath: "/api/company",
    router,
    startJobs() {}, // no scheduled jobs
};
