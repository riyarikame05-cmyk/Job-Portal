import express from "express";
import mongoose from "mongoose";

import Notification from "../models/Notification.js";
import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get the logged-in user's latest notifications and unread count.
router.get("/", verifyToken, async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipient: req.user.id
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();

        const unreadCount = await Notification.countDocuments({
            recipient: req.user.id,
            isRead: false
        });

        return res.json({
            success: true,
            notifications,
            unreadCount
        });
    } catch (error) {
        console.error("Load notifications error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load notifications."
        });
    }
});

// Mark one notification as read.
router.patch("/:id/read", verifyToken, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        // The recipient check prevents users from editing others' notifications.
        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipient: req.user.id
            },
            {
                $set: { isRead: true }
            },
            {
                new: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.json({
            success: true,
            notification
        });
    } catch (error) {
        console.error("Mark notification as read error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update notification."
        });
    }
});

export default router;