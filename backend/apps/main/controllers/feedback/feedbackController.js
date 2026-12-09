import mongoose from "mongoose";
import Feedback from "../../models/Feedback.js";
import User from "../../models/User.js";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const ALLOWED_TYPES = ["feedback", "bug", "user_report", "other"];
const ALLOWED_PRIORITIES = ["low", "medium", "high"];
// The admin list can also show the messages of the public Contact page.
const ADMIN_TYPES = [...ALLOWED_TYPES, "contact"];
const CONTACT_TOPICS = ["about", "partnership", "problem", "other"];
const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const PHONE_PATTERN = /^\+?[0-9 ().-]{6,20}$/;
// Below this time the form was filled by a robot (ms).
const CONTACT_MIN_FILL_MS = 3000;

const cleanText = (value, max) =>
    typeof value === "string" ? value.replace(/\s+\n/g, "\n").trim().slice(0, max) : "";

// POST /api/feedback/contact — public Contact page (no account needed).
// Saved as a Feedback of type "contact", shown in the admin Feedback page.
// Robots: a hidden "website" field and a minimum filling time; both answer
// 201 like a real message so they learn nothing.
export const createContactMessage = async (req, res) => {
    try {
        const body = req.body || {};
        const fakeOk = () =>
            res.status(201).json({ success: true, message: "Your message has been sent." });

        if (typeof body.website === "string" && body.website.trim()) return fakeOk();

        const startedAt = Number(body.startedAt);
        if (Number.isFinite(startedAt) && Date.now() - startedAt < CONTACT_MIN_FILL_MS) return fakeOk();

        const name = cleanText(body.name, 80);
        const email = cleanText(body.email, 254).toLowerCase();
        const phone = cleanText(body.phone, 20);
        const topic = CONTACT_TOPICS.includes(body.topic) ? body.topic : "other";
        const subject = cleanText(body.subject, 150);
        const message = cleanText(body.message, 3000);

        const errors = {};
        if (name.length < 2) errors.name = "NAME_REQUIRED";
        if (!EMAIL_PATTERN.test(email)) errors.email = "EMAIL_INVALID";
        if (phone && !PHONE_PATTERN.test(phone)) errors.phone = "PHONE_INVALID";
        if (subject.length < 3) errors.subject = "SUBJECT_REQUIRED";
        if (message.length < 10) errors.message = "MESSAGE_TOO_SHORT";

        if (Object.keys(errors).length) {
            return res.status(400).json({
                success: false,
                code: "INVALID_CONTACT",
                errors,
                message: "Please check the highlighted fields.",
            });
        }

        // A logged-in visitor is linked to his account (optional).
        const userId =
            req.user?.userId && mongoose.isValidObjectId(req.user.userId)
                ? req.user.userId
                : null;

        await Feedback.create({
            userId,
            email,
            name,
            phone: phone || null,
            topic,
            type: "contact",
            subject,
            description: message,
            priority: topic === "problem" ? "high" : "medium",
            pageUrl: "/contact",
        });

        return res.status(201).json({ success: true, message: "Your message has been sent." });
    } catch (error) {
        console.error("Contact message error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to send your message. Please try again.",
        });
    }
};

// POST /api/property/feedback

// POST /api/property/feedback
export const createFeedback = async (req, res) => {
    const savedFilePaths = [];

    try {
        const userId = req.user?.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }

        const {
            type,
            subject,
            description,
            priority,
            reportedUser,
            pageUrl,
        } = req.body;

        const files = req.files || [];

        // Validate required fields.
        if (
            !type ||
            typeof subject !== "string" ||
            !subject.trim() ||
            typeof description !== "string" ||
            !description.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Type, subject, and description are required.",
            });
        }

        if (!ALLOWED_TYPES.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback type.",
            });
        }

        if (
            priority !== undefined &&
            !ALLOWED_PRIORITIES.includes(priority)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid priority.",
            });
        }

        if (subject.trim().length > 150) {
            return res.status(400).json({
                success: false,
                message: "Subject cannot exceed 150 characters.",
            });
        }

        if (description.trim().length > 5000) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 5000 characters.",
            });
        }

        if (
            type === "user_report" &&
            (
                typeof reportedUser !== "string" ||
                !reportedUser.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please identify the user you want to report.",
            });
        }

        // Never trust the email supplied by the frontend.
        const user = await User.findById(userId).select("email");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User account not found.",
            });
        }

        // Save attachments only after validating the submission.
        const uploadDirectory = path.join(
            process.cwd(),
            "private_uploads",
            "feedback"
        );

        await mkdir(uploadDirectory, { recursive: true });

        const extensionByMimeType = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp",
            "image/gif": ".gif",
            "text/plain": ".txt",
        };

        const attachments = [];

        for (const file of files) {
            const extension = extensionByMimeType[file.mimetype];

            if (!extension) {
                throw new Error("Unsupported attachment file type.");
            }

            const filename = `${randomUUID()}${extension}`;
            const filePath = path.join(uploadDirectory, filename);

            await writeFile(filePath, file.buffer, {
                flag: "wx",
            });

            savedFilePaths.push(filePath);

            attachments.push({
                originalName: path.basename(file.originalname),
                filename,
                path: `private_uploads/feedback/${filename}`,
                mimetype: file.mimetype,
                size: file.size,
            });
        }

        const feedback = await Feedback.create({
            userId: user._id,
            email: user.email,
            type,
            subject: subject.trim(),
            description: description.trim(),
            priority: priority || "medium",
            reportedUser:
                type === "user_report"
                    ? reportedUser.trim()
                    : null,
            pageUrl:
                typeof pageUrl === "string"
                    ? pageUrl.trim() || null
                    : null,
            attachments,
        });

        return res.status(201).json({
            success: true,
            message: "Your submission has been received successfully.",
            feedback: {
                _id: feedback._id,
                type: feedback.type,
                subject: feedback.subject,
                status: feedback.status,
                attachments: feedback.attachments,
                createdAt: feedback.createdAt,
            },
        });
    } catch (error) {
        // Remove uploaded files if saving the submission fails.
        await Promise.all(
            savedFilePaths.map((filePath) =>
                unlink(filePath).catch((cleanupError) => {
                    console.error(
                        "Attachment cleanup error:",
                        cleanupError
                    );
                })
            )
        );

        console.error("Create feedback error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit your feedback. Please try again.",
        });
    }
};

// GET /api/property/feedback/mine
export const getMyFeedback = async (req, res) => {
    try {
        const userId = req.user?.userId;

        if (!userId || !mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }

        const feedback = await Feedback.find({ userId })
            .select("-__v")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: feedback.length,
            feedback,
        });
    } catch (error) {
        console.error("Get my feedback error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve your submissions.",
        });
    }
};




// GET /api/property/feedback/admin-list

export const getAdminFeedback = async (req, res) => {
    try {
        res.set("Cache-Control", "no-store, private");

        const {
            status,
            type,
            priority,
            page = "1",
            limit = "10",
        } = req.query;

        const allowedStatuses = [
            "open",
            "in_progress",
            "resolved",
            "closed",
        ];

        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback status.",
            });
        }

        if (type && !ADMIN_TYPES.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback type.",
            });
        }

        if (priority && !ALLOWED_PRIORITIES.includes(priority)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback priority.",
            });
        }

        const currentPage = Number(page);

        if (
            !Number.isSafeInteger(currentPage) ||
            currentPage < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid page number.",
            });
        }

        const showAll = limit === "all";
        const pageLimit = showAll ? null : Number(limit);

        if (
            !showAll &&
            (
                !Number.isSafeInteger(pageLimit) ||
                pageLimit < 1 ||
                pageLimit > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid limit. Use 10, 50, or all.",
            });
        }

        const filter = {};

        if (status) filter.status = status;
        if (type) filter.type = type;
        if (priority) filter.priority = priority;

        let feedbackQuery = Feedback.find(filter)
            .select("-__v")
            .populate({
                path: "userId",
                select: "firstName lastName email",
            })
            .sort({ createdAt: -1, _id: -1 });

        if (!showAll) {
            feedbackQuery = feedbackQuery
                .skip((currentPage - 1) * pageLimit)
                .limit(pageLimit);
        }

        const [feedbacks, total] = await Promise.all([
            feedbackQuery.lean(),
            Feedback.countDocuments(filter),
        ]);

        const formattedFeedbacks = feedbacks.map((feedback) => ({
            ...feedback,

            attachments: (feedback.attachments || []).map(
                (attachment) => ({
                    _id: attachment._id,
                    originalName: attachment.originalName,
                    filename: attachment.filename,
                    mimetype: attachment.mimetype,
                    size: attachment.size,
                    downloadUrl:
                        `/api/property/feedback/${feedback._id}/attachments/${attachment._id}`,
                })
            ),
        }));

        return res.status(200).json({
            success: true,
            count: formattedFeedbacks.length,
            total,
            page: showAll ? 1 : currentPage,
            limit: showAll ? "all" : pageLimit,
            totalPages: showAll
                ? (total > 0 ? 1 : 0)
                : Math.ceil(total / pageLimit),
            feedbacks: formattedFeedbacks,
        });
    } catch (error) {
        console.error("Get admin feedback error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve feedback submissions.",
        });
    }
};



const ALLOWED_STATUSES = [
    "open",
    "in_progress",
    "resolved",
    "closed",
];

// PATCH /api/property/feedback/:feedbackId/status

export const updateFeedbackStatus = async (req, res) => {
    try {
        res.set("Cache-Control", "no-store, private");

        const { feedbackId } = req.params;
        const { status } = req.body;

        if (!mongoose.isValidObjectId(feedbackId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback ID.",
            });
        }

        if (!ALLOWED_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback status.",
            });
        }

        const feedback = await Feedback.findByIdAndUpdate(
            feedbackId,
            {
                $set: { status },
            },
            {
                returnDocument: "after",
                runValidators: true,
            }
        )
            .select("-__v")
            .populate({
                path: "userId",
                select: "firstName lastName email",
            })
            .lean();

        if (!feedback) {
            return res.status(404).json({
                success: false,
                message: "Feedback submission not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Feedback status updated successfully.",
            feedback,
        });
    } catch (error) {
        console.error("Update feedback status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update feedback status.",
        });
    }
};

// GET /api/property/feedback/:feedbackId/attachments/:attachmentId   (admin)
// Attachments live in private_uploads/ and are never served statically.
export const downloadFeedbackAttachment = async (req, res) => {
    try {
        const { feedbackId, attachmentId } = req.params;

        if (!mongoose.isValidObjectId(feedbackId) || !mongoose.isValidObjectId(attachmentId)) {
            return res.status(400).json({ success: false, message: "Invalid attachment." });
        }

        const feedback = await Feedback.findById(feedbackId).select("attachments").lean();
        const attachment = feedback?.attachments?.find((item) => String(item._id) === String(attachmentId));

        if (!attachment) {
            return res.status(404).json({ success: false, message: "Attachment not found." });
        }

        // Only the stored file name is used, inside the feedback folder.
        const directory = path.join(process.cwd(), "private_uploads", "feedback");
        const filePath = path.join(directory, path.basename(attachment.filename));

        res.setHeader("Content-Type", attachment.mimetype || "application/octet-stream");
        res.setHeader("X-Content-Type-Options", "nosniff");

        return res.download(filePath, path.basename(attachment.originalName || attachment.filename), (error) => {
            if (error && !res.headersSent) {
                res.status(404).json({ success: false, message: "Attachment file is missing." });
            }
        });
    } catch (error) {
        console.error("Download feedback attachment error:", error);
        return res.status(500).json({ success: false, message: "Unable to download the attachment." });
    }
};
