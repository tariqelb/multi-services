// backend/apps/driver/routes/index.js
//
// Driver (taxi) service. Mounted at /api/driver.
//   GET    /api/driver/options                 choices of the forms
//   GET    /api/driver/me                      my driver profile (PUT publish / update, DELETE)
//   PATCH  /api/driver/me/online               go online / offline { online, location? }
//   PATCH  /api/driver/me/visibility           { status: active | hidden }
//   GET    /api/driver/drivers                 public list ?city, area, toCity, online, language, ac, minSeats, q, sort, page
//   GET    /api/driver/drivers/:id             public profile
//   /api/driver/requests/...                   ride requests and price offers (see controllers/rideController.js)
//   GET    /api/driver/rides/driving           rides I drive
//   /api/driver/trips/...                      shared city to city trips (see controllers/tripController.js)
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
    saveMyDriverProfile,
    setMyOnline,
    setMyVisibility,
} from "../controllers/driverProfileController.js";
import {
    acceptOffer,
    cancelRideRequest,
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
import { LIMITS } from "../utils/driverOptions.js";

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
router.delete("/me", authMiddleware, deleteMyDriverProfile);

// Drivers
router.get("/drivers", searchLimiter, listDrivers);
router.get("/drivers/:id", optionalAuthMiddleware, getDriver);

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
router.post("/requests/:id/review", authMiddleware, reviewRide);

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

export default router;
