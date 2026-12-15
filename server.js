import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

import authRoutes from "./routes/authRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Serve only the frontend files.
app.get("/", (req, res) => {
    res.sendFile(path.resolve("index.html"));
});

app.use("/html", express.static(path.resolve("html")));
app.use("/css", express.static(path.resolve("css")));
app.use("/js", express.static(path.resolve("js")));

// Reuse the connection across requests.
let connectionPromise;

async function connectDatabase() {
    if (mongoose.connection.readyState === 1) {
        return;
    }

    if (!connectionPromise) {
        connectionPromise = mongoose.connect(process.env.MONGO_URI)
            .catch(error => {
                connectionPromise = null;
                throw error;
            });
    }

    await connectionPromise;
}

// Connect before handling API requests.
app.use("/api", async (req, res, next) => {
    try {
        await connectDatabase();
        next();
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        res.status(503).json({
            success: false,
            message: "Database connection unavailable."
        });
    }
});

app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/api/test", (req, res) => {
    res.json({
        success: true,
        message: "Job Portal Backend is Working 🚀"
    });
});

// Vercel imports the app instead of opening a local port.
if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 3000;

    connectDatabase()
        .then(() => {
            console.log("MongoDB Connected ✅");
            app.listen(PORT, () => {
                console.log(`Server running on port ${PORT} 🚀`);
            });
        })
        .catch(error => {
            console.error("MongoDB connection error:", error.message);
            process.exit(1);
        });
}

export default app;