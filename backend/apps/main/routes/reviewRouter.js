// backend/apps/main/routes/reviewRouter.js
//
// /api/reviews — the shared reviews of every service
// (see controllers/reviews/reviewController.js).

import { Router } from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import optionalAuthMiddleware from "../middleware/optionalAuthMiddleware.js";
import adminAccess from "../middleware/adminAccessMiddleware.js";
import { createRateLimiter, searchLimiter } from "../middleware/rateLimit.js";
import {
    adminListReviews,
    adminSetReview,
    deleteMyProfileReview,
    listMyReviews,
    listToReview,
    listUserReviews,
    rankingFor,
    replyToReview,
    reportReview,
    reviewDeal,
    saveMyProfileReview,
} from "../controllers/reviews/reviewController.js";

const router = Router();
const writeLimiter = createRateLimiter({ name: "reviews-write", windowMs: 10 * 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many reviews. Please wait a few minutes." });

// Admin first (before /:service).
const moderation = [authMiddleware, adminAccess("reviewsModeration")];
router.get("/admin/list", ...moderation, adminListReviews);
router.patch("/admin/:id", ...moderation, adminSetReview);
router.delete("/admin/:id", ...moderation, adminSetReview);

router.put("/:id/reply", authMiddleware, writeLimiter, replyToReview);
router.delete("/:id/reply", authMiddleware, replyToReview);
router.post("/:id/report", authMiddleware, writeLimiter, reportReview);

router.get("/:service/ranking", searchLimiter, rankingFor);
router.get("/:service/mine", authMiddleware, listMyReviews);
router.get("/:service/to-review", authMiddleware, listToReview);
router.get("/:service/users/:userId", optionalAuthMiddleware, listUserReviews);
router.put("/:service/users/:userId/profile", authMiddleware, writeLimiter, saveMyProfileReview);
router.delete("/:service/users/:userId/profile", authMiddleware, deleteMyProfileReview);
router.post("/:service/deals/:type/:id", authMiddleware, writeLimiter, reviewDeal);

export default router;
