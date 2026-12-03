// backend/apps/main/routes/dealRouter.js
//
// /api/deals — rents, sales and jobs that unlock the deal reviews
// (see controllers/reviews/dealController.js).

import { Router } from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { answerDeal, declareDeal, getItemDeal, withdrawDeal } from "../controllers/reviews/dealController.js";

const router = Router();
const declareLimiter = createRateLimiter({ name: "deals-declare", windowMs: 60 * 60 * 1000, max: 20, key: (req) => req.user?.userId, message: "Too many deals. Please wait a moment." });

router.post("/", authMiddleware, declareLimiter, declareDeal);
router.get("/item", authMiddleware, getItemDeal);
router.patch("/:id", authMiddleware, answerDeal);
router.delete("/:id", authMiddleware, withdrawDeal);

export default router;
