// backend/apps/transporter/routes/index.js
//
// Transporter service. Mounted at /api/transporter.
//   GET    /options                            choices of the forms
//   GET/PUT/DELETE /me                         my transporter profile (PUT: multipart "data" + "images")
//   PATCH  /me/available | /me/visibility | /me/alerts
//   GET    /me/summary                         counters of my pages
//   /portfolio/...                             articles and videos (mine, user/:userId; admin: /admin/portfolio)
//   GET    /me/stats                           my activity: earnings, jobs, prices accepted, rating
//   GET    /transporters                       public list ?city, toCity, area, vehicleType, minKg, service, extras, features, available, q, sort, page, saved
//   GET    /transporters/:id                   public page
//   GET    /saved/ids ; PUT / DELETE /saved/:transporterId
//   /requests/...                              requests, offers, jobs (see controllers/transportRequestController.js)
//   GET/POST /requests/:id/chat                client <-> transporter messages
//   GET    /jobs                               my jobs as a transporter
//   /trips/...                                 return trips: free space between cities, bookings, route alerts (controllers/tripController.js)
//   /admin/...                                 statistics, transporters, requests, trips (admin)

import { Router } from "express";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import optionalAuthMiddleware from "../../main/middleware/optionalAuthMiddleware.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { createRateLimiter, searchLimiter } from "../../main/middleware/rateLimit.js";
import { LIMITS } from "../utils/transportOptions.js";
import {
    deleteMyTransporterProfile,
    getMyStats,
    getMySummary,
    getMyTransporterProfile,
    getTransportOptions,
    getTransporter,
    listSavedIds,
    listTransporters,
    saveMyTransporterProfile,
    setMyAlerts,
    setMyAvailable,
    setMyVisibility,
    setSaved,
    vehicleImages,
} from "../controllers/transporterProfileController.js";
import {
    acceptOffer,
    cancelTransportRequest,
    createTransportRequest,
    declineOffer,
    getTransportRequest,
    listBoard,
    listMyJobs,
    listMyTransportRequests,
    repostTransportRequest,
    reviewJob,
    sendOffer,
    setJobStatus,
    withdrawOffer,
} from "../controllers/transportRequestController.js";
import { getTransportChat as getChat, sendTransportMessage as sendMessage } from "../controllers/transportChatController.js";
import {
    cancelAdminRequest,
    getTransporterStatistics,
    listAdminRequests,
    listAdminTransporters,
    setAdminTransporterStatus,
} from "../controllers/admin/transporterAdminController.js";

import {
    acceptBooking,
    bookTrip,
    cancelBooking,
    countTripContact,
    createTrip,
    createTripAlert,
    deleteTripAlert,
    getTrip,
    listMyBookings,
    listMyTrips,
    listTransporterTrips,
    listTripAlerts,
    listTrips,
    refuseBooking,
    repostTrip,
    setTripAlert,
    setTripStatus,
    updateTrip,
} from "../controllers/tripController.js";
import { listAdminTrips, setAdminTripStatus } from "../controllers/admin/tripAdminController.js";

import { portfolio, portfolioImages } from "../controllers/portfolio/portfolioController.js";
const router = Router();

const requestLimiter = createRateLimiter({ name: "transport-requests", windowMs: 10 * 60 * 1000, max: 10, message: "Too many transport requests. Please wait a few minutes." });
const offerLimiter = createRateLimiter({ name: "transport-offers", windowMs: 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many prices sent. Please wait a moment." });
const chatLimiter = createRateLimiter({ name: "transport-chat", windowMs: 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many messages. Please wait a moment." });

router.get("/health", (req, res) => res.status(200).json({ success: true, service: "transporter" }));
router.get("/options", getTransportOptions);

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
router.get("/me", authMiddleware, getMyTransporterProfile);
router.put("/me", authMiddleware, withImages, saveMyTransporterProfile);
router.delete("/me", authMiddleware, deleteMyTransporterProfile);
router.patch("/me/available", authMiddleware, setMyAvailable);
router.patch("/me/visibility", authMiddleware, setMyVisibility);
router.patch("/me/alerts", authMiddleware, setMyAlerts);
router.get("/me/summary", authMiddleware, getMySummary);
router.get("/me/stats", authMiddleware, getMyStats);

// Reviews: shared (/api/reviews/transporter/...).

// Public list and pages.
router.get("/transporters", searchLimiter, optionalAuthMiddleware, listTransporters);
router.get("/transporters/:id", optionalAuthMiddleware, getTransporter);

// Saved transporters.
router.get("/saved/ids", authMiddleware, listSavedIds);
router.put("/saved/:transporterId", authMiddleware, setSaved);
router.delete("/saved/:transporterId", authMiddleware, setSaved);

// Requests, offers, jobs ("mine" and "board" before ":id").
router.post("/requests", authMiddleware, requestLimiter, createTransportRequest);
router.get("/requests/mine", authMiddleware, listMyTransportRequests);
router.get("/requests/board", authMiddleware, listBoard);
router.get("/jobs", authMiddleware, listMyJobs);
router.get("/requests/:id", authMiddleware, getTransportRequest);
router.post("/requests/:id/repost", authMiddleware, requestLimiter, repostTransportRequest);
router.post("/requests/:id/cancel", authMiddleware, cancelTransportRequest);
router.put("/requests/:id/offer", authMiddleware, offerLimiter, sendOffer);
router.delete("/requests/:id/offer", authMiddleware, withdrawOffer);
router.post("/requests/:id/offers/:offerId/accept", authMiddleware, acceptOffer);
router.post("/requests/:id/offers/:offerId/decline", authMiddleware, declineOffer);
router.patch("/requests/:id/status", authMiddleware, setJobStatus);
router.post("/requests/:id/review", authMiddleware, reviewJob);
router.get("/requests/:id/chat", authMiddleware, getChat);
router.post("/requests/:id/chat", authMiddleware, chatLimiter, sendMessage);

// Return trips ("mine", "bookings", "alerts", "by" before ":id").
const tripLimiter = createRateLimiter({ name: "transport-trips", windowMs: 10 * 60 * 1000, max: 10, key: (req) => req.user?.userId, message: "Too many trips posted. Please wait a few minutes." });
const bookingLimiter = createRateLimiter({ name: "transport-bookings", windowMs: 10 * 60 * 1000, max: 10, key: (req) => req.user?.userId, message: "Too many bookings. Please wait a few minutes." });
router.get("/trips", searchLimiter, optionalAuthMiddleware, listTrips);
router.get("/trips/mine", authMiddleware, listMyTrips);
router.get("/trips/bookings", authMiddleware, listMyBookings);
router.get("/trips/alerts", authMiddleware, listTripAlerts);
router.post("/trips/alerts", authMiddleware, createTripAlert);
router.patch("/trips/alerts/:alertId", authMiddleware, setTripAlert);
router.delete("/trips/alerts/:alertId", authMiddleware, deleteTripAlert);
router.get("/trips/by/:transporterId", optionalAuthMiddleware, listTransporterTrips);
router.post("/trips/bookings/:bookingId/accept", authMiddleware, acceptBooking);
router.post("/trips/bookings/:bookingId/refuse", authMiddleware, refuseBooking);
router.post("/trips/bookings/:bookingId/cancel", authMiddleware, cancelBooking);
router.post("/trips", authMiddleware, tripLimiter, createTrip);
router.get("/trips/:id", optionalAuthMiddleware, getTrip);
router.put("/trips/:id", authMiddleware, updateTrip);
router.post("/trips/:id/status", authMiddleware, setTripStatus);
router.post("/trips/:id/repost", authMiddleware, tripLimiter, repostTrip);
router.post("/trips/:id/contact", optionalAuthMiddleware, countTripContact);
router.post("/trips/:id/book", authMiddleware, bookingLimiter, bookTrip);

// Admin.
const statistics = [authMiddleware, adminAccess("transporterStatistics")];
const moderation = [authMiddleware, adminAccess("transporterModeration")];
router.get("/admin/statistics/:section", ...statistics, getTransporterStatistics);
router.get("/admin/transporters", ...moderation, listAdminTransporters);
router.patch("/admin/transporters/:id", ...moderation, setAdminTransporterStatus);
router.get("/admin/requests", ...moderation, listAdminRequests);
router.post("/admin/requests/:id/cancel", ...moderation, cancelAdminRequest);
router.get("/admin/trips", ...moderation, listAdminTrips);
router.patch("/admin/trips/:id", ...moderation, setAdminTripStatus);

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
