// backend/apps/main/routes/accountRouter.js
//
// /api/account — "My account" of the main service (top bar on the
// dashboard pages): what I have in every service, and my reviews.

import { Router } from "express";

import authMiddleware from "../middleware/authMiddleware.js";
import { getAccountOverview, getAccountReviews } from "../controllers/account/accountOverviewController.js";

const router = Router();

router.get("/overview", authMiddleware, getAccountOverview);
router.get("/reviews", authMiddleware, getAccountReviews);

export default router;
