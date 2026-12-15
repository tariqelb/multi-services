// backend/apps/driver/routes/index.js
//
// Driver (taxi) service. Mounted at /api/driver.
//   GET    /api/driver/options                 choices of the forms
//   GET    /api/driver/me                      my driver profile (PUT publish / update, DELETE)
//   PATCH  /api/driver/me/online               go online / offline { online, location? }
//                                              { keepAlive: true, location } refreshes an online driver only (app in background)
//   PATCH  /api/driver/me/visibility           { status: active | hidden }
//   GET    /api/driver/drivers                 public list ?city, area, toCity, online, language, ac, minSeats, q, sort, page
//   GET    /api/driver/drivers/:id             public profile
//   /api/driver/requests/...                   ride requests and price offers (see controllers/rideController.js)
//   GET    /api/driver/rides/driving           rides I drive
//   PATCH  /api/driver/requests/:id/location   live position of the chosen driver (during the ride)
//   POST   /api/driver/requests/:id/confirm    scheduled ride: the chosen driver confirms ahead
//   GET/POST /api/driver/requests/:id/chat     client <-> driver messages (see controllers/rideChatController.js)
//   PATCH  /api/driver/me/alerts               { sound, whatsapp, sms }  how I am alerted of new requests
//   PATCH  /api/driver/me/pricing              { perKm, pickupFee, minimum, nightPercent }  my prices (price suggestion)
//   GET    /api/driver/me/stats                my rides, earnings, accepted prices
//   GET    /api/driver/me/publications         counters: my trips, requests, bookings, rides, ratings
//   PUT / DELETE /api/driver/favorites/:driverId   my favourite drivers (GET /drivers?favorites=true)
//   /api/driver/trips/...                      shared city to city trips (see controllers/tripController.js)
//   GET    /api/driver/reviews/ranking         taxi drivers ranked by their ratings
//   GET    /api/driver/reviews/mine            my ratings: received (as driver, as client) and given
//   /api/driver/portfolio/...                   articles and videos (mine, user/:userId; admin: /admin/portfolio)
//   GET    /api/driver/drivers/map             online taxis around ?lat&lng&radius (or ?city), approximate places
//   POST   /api/driver/reports                 report a taxi driver or a client
//   /api/driver/admin/...                      statistics, reports, blocking (admin, see controllers/admin/taxiAdminController.js)
//   GET    /api/driver/health                  service check

import { Router } from "express";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import optionalAuthMiddleware from "../../main/middleware/optionalAuthMiddleware.js";
import { createRateLimiter, searchLimiter } from "../../main/middleware/rateLimit.js";
import {
    carImages,
    deleteMyDriverProfile,
    getDriver,
    getDriverOptions,
    getMyDriverProfile,
    listDrivers,
    listTaxiMap,
    saveMyDriverProfile,
    getMyStats,
    getMyPublications,
    listMyReviews,
    setFavorite,
    setMyAlerts,
    setMyPricing,
    setMyOnline,
    setMyVisibility,
} from "../controllers/driverProfileController.js";
import {
    acceptOffer,
    cancelRideRequest,
    confirmScheduledRide,
    createRideRequest,
    declineOffer,
    getRideRequest,
    listMyDrivingRides,
    listMyRequests,
    listRequestsForMe,
    repostRideRequest,
    reviewRide,
    sendOffer,
    setRideStatus,
    updateRideLocation,
    withdrawOffer,
} from "../controllers/rideController.js";
import {
    createTrip,
    getTrip,
    joinTrip,
    leaveTrip,
    listJoinedTrips,
    listMyTrips,
    listTrips,
    removePassenger,
    reviewTrip,
    setTripStatus,
    updateTrip,
} from "../controllers/tripController.js";
import { createReport } from "../controllers/reportController.js";
import { getRideChat, sendRideMessage } from "../controllers/rideChatController.js";
import {
    createBlock,
    getTaxiStatistics,
    getTaxiStatisticsSection,
    listBlocks,
    listReports,
    removeBlock,
    searchPeople,
    updateReport,
} from "../controllers/admin/taxiAdminController.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { LIMITS } from "../utils/driverOptions.js";
import { reviewRankingHandler } from "../../main/services/reviewRanking.js";
import UserReview from "../../main/models/UserReview.js";
import DriverProfile from "../models/DriverProfile.js";

import { portfolio, portfolioImages } from "../controllers/portfolio/portfolioController.js";
const router = Router();

// Asking for a taxi notifies drivers: a few requests per minute at most.
const requestLimiter = createRateLimiter({ name: "driver-requests", windowMs: 10 * 60 * 1000, max: 15, message: "Too many ride requests. Please wait a few minutes." });

router.get("/health", (req, res) => res.status(200).json({ success: true, service: "driver" }));
router.get("/options", getDriverOptions);

// My driver profile. multipart: "data" (the form as JSON) + up to 4 "carImages".
const withCarImages = (req, res, next) =>
    carImages.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message:
                      error.code === "LIMIT_FILE_SIZE"
                          ? "Each photo can be up to 5 MB."
                          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
                            ? `Add up to ${LIMITS.maxCarImages} photos of your taxi.`
                            : error.message,
                  errors: { carImages: error.message },
              })
            : next()
    );
router.get("/me", authMiddleware, getMyDriverProfile);
router.put("/me", authMiddleware, withCarImages, saveMyDriverProfile);
router.patch("/me/online", authMiddleware, setMyOnline);
router.patch("/me/visibility", authMiddleware, setMyVisibility);
router.patch("/me/alerts", authMiddleware, setMyAlerts);
router.patch("/me/pricing", authMiddleware, setMyPricing);
router.get("/me/stats", authMiddleware, getMyStats);
router.get("/me/publications", authMiddleware, getMyPublications);

// Favourite drivers (client)
router.put("/favorites/:driverId", authMiddleware, setFavorite);
router.delete("/favorites/:driverId", authMiddleware, setFavorite);
router.delete("/me", authMiddleware, deleteMyDriverProfile);

// Reviews page: taxi drivers ranked by their clients' ratings (?q, page).
router.get(
    "/reviews/ranking",
    searchLimiter,
    reviewRankingHandler({
        Model: UserReview,
        reviewMatch: { service: "driver", role: "provider", status: "visible" },
        publisherIds: () => DriverProfile.distinct("userId"),
        profileIdsOf: async (userIds) => new Map((await DriverProfile.find({ userId: { $in: userIds } }).select("userId").lean()).map((p) => [String(p.userId), p._id])),
        log: "[Driver]",
    })
);
// My reviews: received as a driver and as a client, and the ones I gave.
router.get("/reviews/mine", authMiddleware, listMyReviews);

// Drivers
router.get("/drivers", searchLimiter, optionalAuthMiddleware, listDrivers);
router.get("/drivers/map", searchLimiter, optionalAuthMiddleware, listTaxiMap);
router.get("/drivers/:id", optionalAuthMiddleware, getDriver);

// Reports (a user) and the admin pages
const reportLimiter = createRateLimiter({ name: "driver-reports", windowMs: 60 * 60 * 1000, max: 10, key: (req) => req.user?.userId, message: "Too many reports. Please try later." });
router.post("/reports", authMiddleware, reportLimiter, createReport);
const statistics = [authMiddleware, adminAccess("taxiStatistics")];
const moderation = [authMiddleware, adminAccess("taxiModeration")];
router.get("/admin/statistics", ...statistics, getTaxiStatistics);
router.get("/admin/statistics/:section", ...statistics, getTaxiStatisticsSection);
router.get("/admin/reports", ...moderation, listReports);
router.patch("/admin/reports/:id", ...moderation, updateReport);
router.get("/admin/blocks", ...moderation, listBlocks);
router.post("/admin/blocks", ...moderation, createBlock);
router.delete("/admin/blocks/:id", ...moderation, removeBlock);
router.get("/admin/people", ...moderation, searchPeople);

// Ride requests and offers (the fixed paths before /:id)
router.post("/requests", authMiddleware, requestLimiter, createRideRequest);
router.get("/requests/mine", authMiddleware, listMyRequests);
router.get("/requests/for-me", authMiddleware, listRequestsForMe);
router.get("/rides/driving", authMiddleware, listMyDrivingRides);
router.get("/requests/:id", authMiddleware, getRideRequest);
router.post("/requests/:id/cancel", authMiddleware, cancelRideRequest);
router.post("/requests/:id/repost", authMiddleware, requestLimiter, repostRideRequest);
router.post("/requests/:id/offers", authMiddleware, sendOffer);
router.delete("/requests/:id/offers/mine", authMiddleware, withdrawOffer);
router.post("/requests/:id/offers/:offerId/accept", authMiddleware, acceptOffer);
router.post("/requests/:id/offers/:offerId/decline", authMiddleware, declineOffer);
router.patch("/requests/:id/status", authMiddleware, setRideStatus);
// Live position of the chosen driver during the ride (every few seconds).
const locationLimiter = createRateLimiter({ name: "driver-location", windowMs: 60 * 1000, max: 30, key: (req) => req.user?.userId, message: "Too many position updates." });
router.patch("/requests/:id/location", authMiddleware, locationLimiter, updateRideLocation);
router.post("/requests/:id/review", authMiddleware, reviewRide);
// Scheduled ride: the chosen driver confirms ahead.
router.post("/requests/:id/confirm", authMiddleware, confirmScheduledRide);
// Chat between the client and each driver about a request (price, time, parcel...).
const chatLimiter = createRateLimiter({ name: "driver-chat", windowMs: 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many messages. Please wait a moment." });
router.get("/requests/:id/chat", authMiddleware, getRideChat);
router.post("/requests/:id/chat", authMiddleware, chatLimiter, sendRideMessage);

// Shared city to city trips
router.get("/trips", searchLimiter, optionalAuthMiddleware, listTrips);
router.get("/trips/mine", authMiddleware, listMyTrips);
router.get("/trips/joined", authMiddleware, listJoinedTrips);
router.post("/trips", authMiddleware, createTrip);
router.get("/trips/:id", optionalAuthMiddleware, getTrip);
router.put("/trips/:id", authMiddleware, updateTrip);
router.post("/trips/:id/status", authMiddleware, setTripStatus);
router.post("/trips/:id/join", authMiddleware, joinTrip);
router.post("/trips/:id/leave", authMiddleware, leaveTrip);
router.delete("/trips/:id/passengers/:passengerId", authMiddleware, removePassenger);
router.post("/trips/:id/review", authMiddleware, reviewTrip);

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
