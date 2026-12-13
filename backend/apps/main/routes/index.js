// backend/apps/main/routes/index.js
//
// Main service: what every service shares. Mounted at /api.
//   /api/auth                          login, signup, Google, password reset
//   /api/profile/me...                 my account and settings
//   /api/profile/me/verification       email / phone / WhatsApp verification
//   /api/profile/me/account-deletion   delete my account
//   /api/notifications                 my notifications
//   /api/feedback                      feedback and reports (whole application)
//   /api/account/overview|reviews      my account: every service, my reviews
//   /api/dashboard/users...            admin: accounts (list, details, suspend)
//   /api/test-email                    email test (admin)

import { Router } from "express";

import authRouter from "./authRouter.js";
import profileRouter from "./profileRouter.js";
import verificationRouter from "./verificationRouter.js";
import accountDeletionRouter from "./accountDeletionRouter.js";
import notificationRouter from "./notificationRouter.js";
import feedbackRouter from "./feedbackRouter.js";
import accountRouter from "./accountRouter.js";
import adminRouter from "./adminRouter.js";
import emailTestRouter from "./emailTestRouter.js";
import reviewRouter from "./reviewRouter.js";
import dealRouter from "./dealRouter.js";
import { getMyShares, getSharePage, recordShare } from "../controllers/shareController.js";
import { forgetPushDevice, getPushPreferences, registerPushDevice, updatePushPreferences } from "../controllers/pushController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import optionalAuthMiddleware from "../middleware/optionalAuthMiddleware.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

// Share button: 60 counted shares per hour and per IP.
const shareLimiter = createRateLimiter({ name: "share", windowMs: 60 * 60 * 1000, max: 60 });

const router = Router();

router.use("/auth", authRouter);
router.use("/profile/me/verification", verificationRouter);
router.use("/profile/me/account-deletion", accountDeletionRouter);
router.use("/profile", profileRouter);
router.use("/notifications", notificationRouter);
// Feedback and reports about the whole application.
router.use("/feedback", feedbackRouter);
router.use("/reviews", reviewRouter);
router.use("/deals", dealRouter);
// My account: every service at a glance, reviews received everywhere.
router.use("/account", accountRouter);
router.use("/dashboard", adminRouter);
router.use("/test-email", emailTestRouter);
// Share links: preview card for WhatsApp, Facebook... then the real page.
// Push notifications: the phones of the signed-in user.
const pushLimiter = createRateLimiter({ name: "push-devices", windowMs: 60 * 60 * 1000, max: 60 });
router.post("/push/devices", pushLimiter, authMiddleware, registerPushDevice);
router.delete("/push/devices", pushLimiter, forgetPushDevice);
router.get("/push/preferences", authMiddleware, getPushPreferences);
router.put("/push/preferences", authMiddleware, updatePushPreferences);

router.get("/s/mine", authMiddleware, getMyShares);
router.get("/s/:type/:id", getSharePage);
router.post("/s/:type/:id/share", shareLimiter, optionalAuthMiddleware, recordShare);

export default router;
