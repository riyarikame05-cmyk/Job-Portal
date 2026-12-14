import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const verifyToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. No token provided."
            });
        }

        const token = authHeader.slice(7);
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.id)
            .select("role tokenVersion")
            .lean();

        if (
            !user ||
            !Number.isInteger(decoded.tokenVersion) ||
            decoded.tokenVersion !== (user.tokenVersion ?? 0)
        ) {
            return res.status(401).json({
                success: false,
                message: "Session invalid. Please log in again."
            });
        }

        req.user = {
            id: String(user._id),
            role: user.role
        };

        return next();
    } catch (error) {
        if (error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError" ||
            error.name === "CastError") {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired token."
            });
        }

        console.error("Authentication error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to verify your session."
        });
    }
};

export const recruiterOnly = (req, res, next) => {
    if (req.user?.role !== "Recruiter") {
        return res.status(403).json({
            success: false,
            message: "Recruiter access only."
        });
    }

    next();
};