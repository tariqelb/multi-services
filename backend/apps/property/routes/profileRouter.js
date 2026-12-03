// backend/apps/property/routes/profileRouter.js
//
// /api/property/profiles — public profile of a publisher.
// Reviews are shared: /api/reviews/property/... (main/controllers/reviews).

import { Router } from "express";

import { getPublicProfile } from "../controllers/profiles/publicProfileController.js";

const router = Router();

// Public user profile
router.get("/:userId", getPublicProfile);

export default router;
