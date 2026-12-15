import mongoose from "mongoose";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

function getBucket() {
    if (!mongoose.connection.db) {
        throw new Error("Database is not connected.");
    }

    return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
        bucketName: "resumes"
    });
}

export async function saveResume(buffer) {
    const bucket = getBucket();
    const upload = bucket.openUploadStream("resume.pdf", {
        contentType: "application/pdf"
    });

    try {
        await pipeline(Readable.from([buffer]), upload);
        return upload.id.toString();
    } catch (error) {
        // GridFS may have written chunks even if the upload failed.
        try {
            await bucket.delete(upload.id);
        } catch {
            // The file record may not exist yet.
        }
        throw error;
    }
}

export function getResumeBucket() {
    return getBucket();
}