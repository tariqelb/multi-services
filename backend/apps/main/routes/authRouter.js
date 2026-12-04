//backend/apps/main/routes/authRouter.js
import express from "express";
import jwt from "jsonwebtoken";
import authMiddleware from "../middleware/authMiddleware.js";
import {
    login,
    signup,
    getMe,
    logout,
    verifyEmail,
    resendVerificationCode,
} from "../controllers/auth/authController.js";

import { googleConfig, googleLogin } from "../controllers/auth/googleAuthController.js";

import {
    forgotPassword,
    resetPassword,
} from "../controllers/auth/PasswordResetController.js";

import {
    loginLimiter,
    signupLimiter,
    emailSendLimiter,
    codeCheckLimiter,
} from "../middleware/rateLimit.js";

const router = express.Router();

router.post("/login", loginLimiter, login);
router.post("/signup", signupLimiter, signup);
router.post("/google", loginLimiter, (req, res) => googleLogin(req, res));
router.get("/google/config", googleConfig);
router.get("/me", authMiddleware, getMe);
// Short ticket for the live connection (socket.io). The site calls the API
// through its own address (Vercel proxy), so the login cookie never reaches
// the socket server directly: the socket sends this ticket instead.
router.get("/socket-token", authMiddleware, (req, res) => {
    const token = jwt.sign({ userId: req.user.userId, purpose: "socket" }, process.env.JWT_SECRET, { expiresIn: "2m", algorithm: "HS256" });
    res.set("Cache-Control", "no-store");
    return res.status(200).json({ success: true, token });
});
router.post("/logout", logout);
router.post("/verify-email", codeCheckLimiter, verifyEmail);
router.post("/resend-code", emailSendLimiter, resendVerificationCode);
router.post("/forgot-password", emailSendLimiter, forgotPassword);
router.post("/reset-password", codeCheckLimiter, resetPassword);


export default router;