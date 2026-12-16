// backend/apps/courier/routes/index.js
//
// Delivery man service. Mounted at /api/courier.
//   GET    /options                            choices of the forms
//   GET/PUT/DELETE /me                         my courier profile (PUT: multipart "data" + "images")
//   PATCH  /me/available | /me/visibility | /me/alerts
//   GET    /me/summary                         counters of my pages
//   /portfolio/...                             articles and videos (mine, user/:userId; admin: /admin/portfolio)
//   GET    /me/stats                           my activity: earnings, jobs, prices accepted, rating
//   GET    /couriers                       public list ?city, toCity, area, vehicleType, minKg, service, extras, features, available, q, sort, page, saved
//   GET    /couriers/:id                   public page
//   GET    /saved/ids ; PUT / DELETE /saved/:courierId
//   /requests/...                              requests, offers, jobs (see controllers/deliveryRequestController.js)
//   GET/POST /requests/:id/chat                client <-> courier messages
//   GET    /jobs                               my jobs as a courier
//   PATCH  /me/location                        my position while available (shown rounded)
//   GET    /couriers/map                       available delivery men around ?lat&lng (or ?city)
//   POST   /requests/:id/received | /proof     client confirms / delivery man's photo
//   /addresses                                 client's saved addresses (see controllers/addressController.js)
//   /admin/...                                 statistics, delivery men, requests (admin)

import { Router } from "express";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import optionalAuthMiddleware from "../../main/middleware/optionalAuthMiddleware.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { createRateLimiter, searchLimiter } from "../../main/middleware/rateLimit.js";
import { LIMITS } from "../utils/deliveryOptions.js";
import {
    deleteMyCourierProfile,
    getMyStats,
    getMySummary,
    getMyCourierProfile,
    getDeliveryOptions,
    getCourier,
    listSavedIds,
    listCouriers,
    saveMyCourierProfile,
    setMyAlerts,
    setMyPricing,
    setMyAvailable,
    setMyLocation,
    listCourierMap,
    setMyVisibility,
    setSaved,
    vehicleImages,
} from "../controllers/courierProfileController.js";
import {
    acceptOffer,
    addProof,
    cancelDeliveryRequest,
    confirmReceived,
    proofImages,
    createDeliveryRequest,
    declineOffer,
    getDeliveryRequest,
    listBoard,
    listMyJobs,
    listMyDeliveryRequests,
    repostDeliveryRequest,
    reviewJob,
    sendOffer,
    setJobStatus,
    withdrawOffer,
} from "../controllers/deliveryRequestController.js";
import { createAddress, deleteAddress, listAddresses, markAddressUsed, updateAddress } from "../controllers/addressController.js";
import { getDeliveryChat as getChat, sendDeliveryMessage as sendMessage } from "../controllers/deliveryChatController.js";
import {
    cancelAdminRequest,
    getCourierStatistics,
    listAdminRequests,
    listAdminCouriers,
    setAdminCourierStatus,
} from "../controllers/admin/courierAdminController.js";

import { portfolio, portfolioImages } from "../controllers/portfolio/portfolioController.js";
const router = Router();

const requestLimiter = createRateLimiter({ name: "delivery-requests", windowMs: 10 * 60 * 1000, max: 10, message: "Too many delivery requests. Please wait a few minutes." });
const offerLimiter = createRateLimiter({ name: "delivery-offers", windowMs: 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many prices sent. Please wait a moment." });
const chatLimiter = createRateLimiter({ name: "delivery-chat", windowMs: 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many messages. Please wait a moment." });

router.get("/health", (req, res) => res.status(200).json({ success: true, service: "courier" }));
router.get("/options", getDeliveryOptions);

// My profile. multipart: "data" (the form as JSON) + up to 8 "images".
const withImages = (req, res, next) =>
    vehicleImages.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message:
                      error.code === "LIMIT_FILE_SIZE"
                          ? "Each photo can be up to 5 MB."
                          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
                            ? `Add up to ${LIMITS.maxImages} photos of your vehicle.`
                            : error.message,
                  errors: { images: error.message },
              })
            : next()
    );
router.get("/me", authMiddleware, getMyCourierProfile);
router.put("/me", authMiddleware, withImages, saveMyCourierProfile);
router.delete("/me", authMiddleware, deleteMyCourierProfile);
router.patch("/me/available", authMiddleware, setMyAvailable);
router.patch("/me/visibility", authMiddleware, setMyVisibility);
router.patch("/me/alerts", authMiddleware, setMyAlerts);
router.patch("/me/pricing", authMiddleware, setMyPricing);
const locationLimiter = createRateLimiter({ name: "courier-location", windowMs: 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many position updates." });
router.patch("/me/location", authMiddleware, locationLimiter, setMyLocation);
router.get("/me/summary", authMiddleware, getMySummary);
router.get("/me/stats", authMiddleware, getMyStats);

// Reviews: shared (/api/reviews/courier/...).

// Public list and pages.
router.get("/couriers", searchLimiter, optionalAuthMiddleware, listCouriers);
router.get("/couriers/map", searchLimiter, optionalAuthMiddleware, listCourierMap);
router.get("/couriers/:id", optionalAuthMiddleware, getCourier);

// Saved couriers.
router.get("/saved/ids", authMiddleware, listSavedIds);
router.put("/saved/:courierId", authMiddleware, setSaved);
router.delete("/saved/:courierId", authMiddleware, setSaved);

// Saved addresses (client)
router.get("/addresses", authMiddleware, listAddresses);
router.post("/addresses", authMiddleware, createAddress);
router.put("/addresses/:id", authMiddleware, updateAddress);
router.delete("/addresses/:id", authMiddleware, deleteAddress);
router.post("/addresses/:id/used", authMiddleware, markAddressUsed);

// Requests, offers, jobs ("mine" and "board" before ":id").
router.post("/requests", authMiddleware, requestLimiter, createDeliveryRequest);
router.get("/requests/mine", authMiddleware, listMyDeliveryRequests);
router.get("/requests/board", authMiddleware, listBoard);
router.get("/jobs", authMiddleware, listMyJobs);
router.get("/requests/:id", authMiddleware, getDeliveryRequest);
router.post("/requests/:id/repost", authMiddleware, requestLimiter, repostDeliveryRequest);
router.post("/requests/:id/cancel", authMiddleware, cancelDeliveryRequest);
router.put("/requests/:id/offer", authMiddleware, offerLimiter, sendOffer);
router.delete("/requests/:id/offer", authMiddleware, withdrawOffer);
router.post("/requests/:id/offers/:offerId/accept", authMiddleware, acceptOffer);
router.post("/requests/:id/offers/:offerId/decline", authMiddleware, declineOffer);
const statusLimiter = createRateLimiter({ name: "delivery-status", windowMs: 60 * 1000, max: 15, key: (req) => req.user?.userId, message: "Too many tries. Please wait a moment." });
router.patch("/requests/:id/status", authMiddleware, statusLimiter, setJobStatus);
router.post("/requests/:id/received", authMiddleware, confirmReceived);
const withProof = (req, res, next) =>
    proofImages.middleware(req, res, (error) => (error ? res.status(400).json({ success: false, message: error.code === "LIMIT_FILE_SIZE" ? "The photo can be up to 5 MB." : error.message }) : next()));
router.post("/requests/:id/proof", authMiddleware, withProof, addProof);
router.post("/requests/:id/review", authMiddleware, reviewJob);
router.get("/requests/:id/chat", authMiddleware, getChat);
router.post("/requests/:id/chat", authMiddleware, chatLimiter, sendMessage);

// Admin.
const statistics = [authMiddleware, adminAccess("courierStatistics")];
const moderation = [authMiddleware, adminAccess("courierModeration")];
router.get("/admin/statistics/:section", ...statistics, getCourierStatistics);
router.get("/admin/couriers", ...moderation, listAdminCouriers);
router.patch("/admin/couriers/:id", ...moderation, setAdminCourierStatus);
router.get("/admin/requests", ...moderation, listAdminRequests);
router.post("/admin/requests/:id/cancel", ...moderation, cancelAdminRequest);

// Portfolio: articles with photos and YouTube videos (same rules as the other services).
const withPortfolioImages = (req, res, next) =>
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
router.post("/portfolio", authMiddleware, withPortfolioImages, portfolio.create);
router.put("/portfolio/:id", authMiddleware, withPortfolioImages, portfolio.update);
router.delete("/portfolio/:id", authMiddleware, portfolio.remove);
router.get("/admin/portfolio", ...moderation, portfolio.adminList);
router.delete("/admin/portfolio/:id", ...moderation, portfolio.adminDelete);

export default router;
