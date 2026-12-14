import express from "express";
import { rateLimit } from "express-rate-limit";

import {
    register,
    login,
    getProfile,
    updateProfile,
    forgotPassword,
    resetPassword
} from "../controllers/authController.js";

import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many reset attempts. Please try again later."
    }
});

router.post("/register", register);
router.post("/login", login);

router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword);

router.get("/profile", verifyToken, getProfile);
router.put("/profile", verifyToken, updateProfile);

export default router;