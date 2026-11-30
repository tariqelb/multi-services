// backend/apps/main/routes/feedbackRouter.js
//
// /api/feedback — feedback and reports about the whole application (every
// service). Moved from the property service; /api/property/feedback still
// answers (same router) for older clients.
//
//   POST  /api/feedback                                   send (with attachments)
//   GET   /api/feedback/mine                              my feedback
//   GET   /api/feedback/admin-list                        admin ("feedback" section)
//   PATCH /api/feedback/:feedbackId/status                admin
//   GET   /api/feedback/:feedbackId/attachments/:id       admin download

import express from "express";

import {
    createFeedback,
    getMyFeedback,
    getAdminFeedback,
} from "../controllers/feedback/feedbackController.js";
import {
    updateFeedbackStatus,
    downloadFeedbackAttachment,
} from "../controllers/feedback/feedbackController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminAccess from "../middleware/adminAccessMiddleware.js";
import { uploadFeedbackAttachments } from "../middleware/feedbackUpload.js";

const router = express.Router();

// Authenticated users
router.post(
    "/",
    authMiddleware,
    uploadFeedbackAttachments,
    createFeedback
);

router.get("/mine", authMiddleware, getMyFeedback);

// Administrators only
router.get(
    "/admin-list",
    authMiddleware,
    adminAccess("feedback"),
    getAdminFeedback
);

router.patch(
    "/:feedbackId/status",
    authMiddleware,
    adminAccess("feedback"),
    updateFeedbackStatus
);

router.get(
    "/:feedbackId/attachments/:attachmentId",
    authMiddleware,
    adminAccess("feedback"),
    downloadFeedbackAttachment
);

export default router;

