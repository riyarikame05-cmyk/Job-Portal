import multer from "multer";
import path from "node:path";

const storage = multer.memoryStorage();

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
        fileSize: 4 * 1024 * 1024, // 4 MB
        files: 1
    }
});

export default upload;