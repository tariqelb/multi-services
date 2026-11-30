// backend/apps/vehicles/routes/requestRouter.js
//
// /api/vehicles/requests — "I am looking for..." vehicle requests.
// See controllers/requests/requestController.js for every route.

import { Router } from "express";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { createRateLimiter } from "../../main/middleware/rateLimit.js";
import {
    adminDeleteRequest,
    adminListRequests,
    closeRequest,
    createRequest,
    deleteRequest,
    getBoard,
    getMyReplies,
    getMyRequests,
    getRequest,
    getUserPublicRequests,
    renewRequest,
    respondToRequest,
    shareContact,
} from "../controllers/requests/requestController.js";
import { requestImages } from "../services/requests/requestImages.js";

const router = Router();

// Per account: posting requests and replying.
const byUser = (req) => String(req.user?.userId || req.ip);
const postLimiter = createRateLimiter({ name: "vehicles-request-post", windowMs: 60 * 60 * 1000, max: 10, key: byUser, message: "Too many requests posted. Please try again later." });
const replyLimiter = createRateLimiter({ name: "vehicles-request-reply", windowMs: 60 * 60 * 1000, max: 60, key: byUser, message: "Too many replies. Please try again later." });

router.get("/mine", authMiddleware, getMyRequests);
router.get("/board", authMiddleware, getBoard);
router.get("/replies", authMiddleware, getMyReplies);

// Public profile (no login needed, like the profiles themselves).
router.get("/user/:userId", getUserPublicRequests);

// Admin panel: section "vehicleRequests".
router.get("/admin", authMiddleware, adminAccess("vehicleRequests"), adminListRequests);
router.delete("/admin/:id", authMiddleware, adminAccess("vehicleRequests"), adminDeleteRequest);

// JSON, or multipart with up to 5 "images" (spare part requests).
router.post("/", authMiddleware, postLimiter, requestImages.middleware, createRequest);
router.get("/:id", authMiddleware, getRequest);
router.patch("/:id", authMiddleware, closeRequest);
router.post("/:id/renew", authMiddleware, renewRequest);
router.delete("/:id", authMiddleware, deleteRequest);
router.post("/:id/responses", authMiddleware, replyLimiter, respondToRequest);
router.post("/:id/responses/:responseId/share", authMiddleware, shareContact);

export default router;
