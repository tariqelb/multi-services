// backend/apps/workers/routes/index.js
//
// Daily worker service. Mounted at /api/workers.
//   GET    /api/workers/options          trades, specialties and choices
//   GET    /api/workers                  list: one card per trade offer
//   GET    /api/workers/map              workers with a workshop or an area link (map page)
//   GET    /api/workers/search           one search: workers, material market, wanted ads (search page)
//            ?q, trade, specialty, city, available, urgent, team, language,
//             priceType, maxPrice, minExperience, noDeposit, sort, page, limit
//   GET    /api/workers/me               my profile (+ prefill and contact check)
//   PUT    /api/workers/me               publish / update my profile
//   PATCH  /api/workers/me/availability  { status: available|busy, busyUntil }
//   PATCH  /api/workers/me/visibility    { status: active|hidden }
//   DELETE /api/workers/me               delete my profile and portfolio
//   /api/workers/portfolio/...           articles and videos (see portfolio routes below)
//   PATCH  /api/workers/me/job-alerts    { enabled, frequency: instant|daily, notification, email }
//   /api/workers/jobs/...                job requests (see controllers/jobController.js)
//   GET    /api/workers/admin/jobs       admin review of job requests (DELETE /:id)
//   /api/workers/materials/...           material market (see controllers/materialController.js)
//   GET    /api/workers/admin/materials  admin review of material listings (DELETE /:id)
//   /api/workers/materials/wanted/...    wanted ads (see controllers/materialWantedController.js)
//   GET    /api/workers/admin/wanted     admin review of wanted ads (DELETE /:id)
//   GET    /api/workers/admin/statistics/:tab   Daily worker › Statistics (overview, activity, demand, market, views, external-clicks, contacts, saved)
//   POST   /api/workers/stats/contact    call / WhatsApp button pressed
//   GET    /api/workers/reviews/ranking  workers ranked by their reviews (?q, page)
//   GET    /api/workers/reviews/:userId  reviews of a worker (PUT add/change mine, DELETE mine)
//   DELETE /api/workers/admin/reviews/:id  admin moderation
//   GET    /api/workers/me/publications  "My publications" page summary
//   GET    /api/workers/admin/publications        admin review (DELETE /:id)
//   GET    /api/workers/admin/portfolio           admin portfolio review (DELETE /:id)
//   GET    /api/workers/saved            my saved worker profiles (GET /saved/ids, PUT / DELETE /saved/:workerId)
//   GET    /api/workers/user/:userId     { id } of a user's worker profile
//   *      /api/workers/external-profiles  profiles from other websites (externalProfileRouter)
//   GET    /api/workers/:id              public profile page
//   GET    /api/workers/health           service check

import { getWorkersMap } from "../controllers/workerMapController.js";
import { searchWorkerService } from "../controllers/workerSearchController.js";
import { reviewRankingHandler } from "../../main/services/reviewRanking.js";
import WorkerReview from "../models/WorkerReview.js";
import WorkerProfile from "../models/WorkerProfile.js";
import { Router } from "express";

import externalProfileRouter from "./externalProfileRouter.js";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import optionalAuthMiddleware from "../../main/middleware/optionalAuthMiddleware.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { searchLimiter } from "../../main/middleware/rateLimit.js";
import {
    createDeleteMine,
    getMyWorkerProfile,
    getWorker,
    getWorkerIdByUser,
    getWorkerOptions,
    listWorkers,
    saveMyWorkerProfile,
    setMyAvailability,
    setMyVisibility,
    workplaceImages,
} from "../controllers/workerController.js";
import { deleteWorkerPublication, getWorkerPublications } from "../controllers/admin/workerAdminController.js";
import { listSavedWorkerIds, listSavedWorkers, setSavedWorker } from "../controllers/savedWorkerController.js";
import { portfolio, portfolioImages } from "../controllers/portfolio/portfolioController.js";
import {
    chooseWorker,
    createJobRequest,
    deleteJobRequest,
    getJobRequest,
    jobMedia,
    listJobsForMe,
    listMyJobRequests,
    respondToJob,
    setJobStatus,
    setMyJobAlerts,
    updateJobRequest,
} from "../controllers/jobController.js";
import { deleteAdminJobRequest, getAdminJobRequests } from "../controllers/admin/jobAdminController.js";
import {
    answerMaterialRequest,
    createMaterial,
    deleteMaterial,
    getMaterial,
    getMaterialOptions,
    listMaterials,
    listMyMaterialRequests,
    listMyMaterials,
    materialImages,
    sendMaterialRequest,
    setMaterialStatus,
    updateMaterial,
} from "../controllers/materialController.js";
import { deleteAdminMaterial, deleteAdminWanted, getAdminMaterials, getAdminWanted } from "../controllers/admin/materialAdminController.js";
import {
    answerOffer,
    createWanted,
    deleteWanted,
    getWanted,
    listMyOffers,
    listMyWanted,
    listWanted,
    sendOffer,
    setWantedStatus,
    updateWanted,
    wantedImages,
} from "../controllers/materialWantedController.js";
import { deleteAdminWorkerReview, deleteMyWorkerReview, listWorkerReviews, saveWorkerReview } from "../controllers/workerReviewController.js";
import { getMyPublications } from "../controllers/myPublicationsController.js";
import { trackContact } from "../controllers/statsTrackingController.js";
import {
    getWorkerActivity,
    getWorkerContacts,
    getWorkerSaved,
    getWorkerDemand,
    getWorkerExternalClicks,
    getWorkerMarket,
    getWorkerOverview,
    getWorkerViews,
} from "../controllers/admin/workerStatisticsController.js";

const router = Router();

router.get("/health", (req, res) => res.status(200).json({ success: true, service: "workers" }));

router.get("/options", getWorkerOptions);
router.get("/", searchLimiter, listWorkers);
router.get("/map", searchLimiter, getWorkersMap);
// One search: workers, material market and wanted ads (search page).
router.get("/search", searchLimiter, searchWorkerService);

// My profile
router.get("/me", authMiddleware, getMyWorkerProfile);
// multipart: "data" (the form as JSON) + up to 4 "workplaceImages"
const withWorkplaceImages = (req, res, next) =>
    workplaceImages.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message:
                      error.code === "LIMIT_FILE_SIZE"
                          ? "Each photo can be up to 5 MB."
                          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
                            ? "Add up to 4 photos of your place."
                            : error.message,
                  errors: { "workplace.images": error.message },
              })
            : next()
    );
router.put("/me", authMiddleware, withWorkplaceImages, saveMyWorkerProfile);
router.patch("/me/availability", authMiddleware, setMyAvailability);
router.patch("/me/visibility", authMiddleware, setMyVisibility);
router.delete("/me", authMiddleware, createDeleteMine({ deletePortfolio: portfolio.deleteUserItems }));

router.patch("/me/job-alerts", authMiddleware, setMyJobAlerts);
router.get("/me/publications", authMiddleware, getMyPublications);

// Reviews of workers
// Reviews page: workers ranked by their reviews (?q, page). Before /reviews/:userId.
router.get(
    "/reviews/ranking",
    searchLimiter,
    reviewRankingHandler({
        Model: WorkerReview,
        publisherIds: () => WorkerProfile.distinct("userId"),
        profileIdsOf: async (userIds) => new Map((await WorkerProfile.find({ userId: { $in: userIds } }).select("userId").lean()).map((p) => [String(p.userId), p._id])),
        log: "[Workers]",
    })
);
router.get("/reviews/:userId", optionalAuthMiddleware, listWorkerReviews);
router.put("/reviews/:userId", authMiddleware, saveWorkerReview);
router.delete("/reviews/:userId", authMiddleware, deleteMyWorkerReview);

// Job requests (clients post, matching workers answer). Logged-in users only.
router.post("/jobs", authMiddleware, jobMedia.middleware, createJobRequest);
router.get("/jobs/mine", authMiddleware, listMyJobRequests);
router.get("/jobs/for-me", authMiddleware, listJobsForMe);
router.get("/jobs/:id", authMiddleware, getJobRequest);
router.patch("/jobs/:id", authMiddleware, jobMedia.middleware, updateJobRequest);
router.post("/jobs/:id/respond", authMiddleware, respondToJob);
router.post("/jobs/:id/choose/:responseId", authMiddleware, chooseWorker);
router.patch("/jobs/:id/status", authMiddleware, setJobStatus);
router.delete("/jobs/:id", authMiddleware, deleteJobRequest);

// Material market (anyone signed in publishes; contact shared when a request is accepted)
// multipart: "data" (the form as JSON) + up to 8 "images"
const withMaterialImages = (req, res, next) =>
    materialImages.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message:
                      error.code === "LIMIT_FILE_SIZE"
                          ? "Each photo can be up to 5 MB."
                          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
                            ? `Add up to ${materialImages.maxFiles} photos.`
                            : error.message,
                  errors: { images: error.message },
              })
            : next()
    );
// Wanted ads ("I am looking for…"), before /materials/:id. multipart: "data" + up to 3 "images"
const withWantedImages = (req, res, next) =>
    wantedImages.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message: error.code === "LIMIT_FILE_SIZE" ? "Each photo can be up to 5 MB." : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE" ? `Add up to ${wantedImages.maxFiles} photos.` : error.message,
                  errors: { images: error.message },
              })
            : next()
    );
router.get("/materials/wanted", searchLimiter, listWanted);
router.get("/materials/wanted/mine", authMiddleware, listMyWanted);
router.get("/materials/wanted/offers/mine", authMiddleware, listMyOffers);
router.get("/materials/wanted/:id", optionalAuthMiddleware, getWanted);
router.post("/materials/wanted", authMiddleware, withWantedImages, createWanted);
router.patch("/materials/wanted/:id", authMiddleware, withWantedImages, updateWanted);
router.patch("/materials/wanted/:id/status", authMiddleware, setWantedStatus);
router.delete("/materials/wanted/:id", authMiddleware, deleteWanted);
router.post("/materials/wanted/:id/offers", authMiddleware, sendOffer);
router.patch("/materials/wanted/:id/offers/:offerId", authMiddleware, answerOffer);

router.get("/materials/options", getMaterialOptions);
router.get("/materials", searchLimiter, listMaterials);
router.get("/materials/mine", authMiddleware, listMyMaterials);
router.get("/materials/requests/mine", authMiddleware, listMyMaterialRequests);
router.get("/materials/:id", optionalAuthMiddleware, getMaterial);
router.post("/materials", authMiddleware, withMaterialImages, createMaterial);
router.patch("/materials/:id", authMiddleware, withMaterialImages, updateMaterial);
router.patch("/materials/:id/status", authMiddleware, setMaterialStatus);
router.delete("/materials/:id", authMiddleware, deleteMaterial);
router.post("/materials/:id/requests", authMiddleware, sendMaterialRequest);
router.patch("/materials/:id/requests/:requestId", authMiddleware, answerMaterialRequest);

// Portfolio (same rules as property and vehicles)
const withImages = (req, res, next) =>
    portfolioImages.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message:
                      error.code === "LIMIT_FILE_SIZE"
                          ? "Each photo can be up to 5 MB."
                          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
                            ? "An article can have up to 4 photos."
                            : error.message,
              })
            : next()
    );
router.get("/portfolio/mine", authMiddleware, portfolio.getMine);
router.get("/portfolio/user/:userId", portfolio.getUserPortfolio);
router.post("/portfolio", authMiddleware, withImages, portfolio.create);
router.put("/portfolio/:id", authMiddleware, withImages, portfolio.update);
router.delete("/portfolio/:id", authMiddleware, portfolio.remove);

// Profiles published on other websites (Mo9ef, Khadamat Services...).
router.use("/external-profiles", externalProfileRouter);

// Call / WhatsApp buttons pressed (Daily worker › Statistics). Views and
// searches are counted by the server when the pages are loaded.
router.post("/stats/contact", optionalAuthMiddleware, trackContact);

// Admin: Daily worker › Statistics
const statistics = [authMiddleware, adminAccess("workerStatistics")];
router.get("/admin/statistics/overview", ...statistics, getWorkerOverview);
router.get("/admin/statistics/activity", ...statistics, getWorkerActivity);
router.get("/admin/statistics/demand", ...statistics, getWorkerDemand);
router.get("/admin/statistics/market", ...statistics, getWorkerMarket);
router.get("/admin/statistics/views", ...statistics, getWorkerViews);
router.get("/admin/statistics/external-clicks", ...statistics, getWorkerExternalClicks);
router.get("/admin/statistics/contacts", ...statistics, getWorkerContacts);
router.get("/admin/statistics/saved", ...statistics, getWorkerSaved);

// Admin panel
const review = [authMiddleware, adminAccess("workerPublications")];
router.get("/admin/publications", ...review, getWorkerPublications);
router.delete("/admin/publications/:id", ...review, deleteWorkerPublication);
router.get("/admin/portfolio", ...review, portfolio.adminList);
router.get("/admin/jobs", ...review, getAdminJobRequests);
router.delete("/admin/jobs/:id", ...review, deleteAdminJobRequest);
router.get("/admin/materials", ...review, getAdminMaterials);
router.delete("/admin/materials/:id", ...review, deleteAdminMaterial);
router.get("/admin/wanted", ...review, getAdminWanted);
router.delete("/admin/wanted/:id", ...review, deleteAdminWanted);
router.delete("/admin/reviews/:id", ...review, deleteAdminWorkerReview);
router.delete("/admin/portfolio/:id", ...review, portfolio.adminDelete);

// Public profile of a user (portfolio review links), then /:id last.
router.get("/user/:userId", optionalAuthMiddleware, getWorkerIdByUser);
// Saved profiles (before "/:id")
router.get("/saved", authMiddleware, listSavedWorkers);
router.get("/saved/ids", authMiddleware, listSavedWorkerIds);
router.put("/saved/:workerId", authMiddleware, setSavedWorker);
router.delete("/saved/:workerId", authMiddleware, setSavedWorker);

router.get("/:id", optionalAuthMiddleware, getWorker);

export default router;
