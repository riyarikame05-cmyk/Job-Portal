import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { randomInt } from "node:crypto";

// Keep this folder private: do not serve it with express.static.
const uploadDirectory = path.resolve("uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDirectory);
    },

    filename: (req, file, callback) => {
        // Numeric filename remains compatible with the download controller.
        const uniqueName = `${Date.now()}${randomInt(100000, 1000000)}.pdf`;
        callback(null, uniqueName);
    }
});

const fileFilter = (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (extension !== ".pdf" || file.mimetype !== "application/pdf") {
        return callback(new Error("Please upload a PDF file."));
    }

    callback(null, true);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
        files: 1
    }
});

export default upload;