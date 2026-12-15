import Notification from "../models/Notification.js";
import Job from "../models/Job.js";
import {
    saveResume,
    getResumeBucket
} from "../utils/resumeStorage.js";


// Close or reopen a job owned by the logged-in recruiter.
export const updateJobStatus = async (req, res) => {
    try {
        const { status } = req.body;

        if (!["Active", "Closed"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job status."
            });
        }

        const job = await Job.findOneAndUpdate(
            {
                _id: req.params.id,
                recruiter: req.user.id
            },
            { $set: { status } },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("_id status");

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found or you do not own this job."
            });
        }

        return res.json({
            success: true,
            message: status === "Closed"
                ? "Job closed successfully."
                : "Job reopened successfully.",
            job
        });
    } catch (error) {
        console.error("Update job status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update job status."
        });
    }
};


// Apply only while the job is active.
export const applyToActiveJob = async (req, res) => {
    let resumeId = null;
    let applicationSaved = false;
    let updateAttempted = false;

    try {
        const uploadedFile = req.file;

        if (!uploadedFile) {
            return res.status(400).json({
                success: false,
                message: "Please upload a PDF resume."
            });
        }

        // Check the PDF file signature.
        if (
            uploadedFile.buffer.length < 5 ||
            uploadedFile.buffer.subarray(0, 5).toString("ascii") !== "%PDF-"
        ) {
            return res.status(400).json({
                success: false,
                message: "The uploaded file is not a valid PDF."
            });
        }

        const job = await Job.findById(req.params.id)
            .select("_id recruiter status");

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found."
            });
        }

        if (String(job.recruiter) === String(req.user.id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot apply to your own job."
            });
        }

        if (job.status !== "Active") {
            return res.status(400).json({
                success: false,
                message: "This job is closed and no longer accepts applications."
            });
        }

        resumeId = await saveResume(uploadedFile.buffer);

        // Check status and duplicates atomically when adding the application.
        updateAttempted = true;

        const updatedJob = await Job.findOneAndUpdate(
            {
                _id: job._id,
                status: "Active",
                "applicants.userId": { $ne: req.user.id }
            },
            {
                $push: {
                    applicants: {
                        userId: req.user.id,
                        status: "Applied",
                        resume: `gridfs:${resumeId}`,
                        coverLetter: req.body?.coverLetter || ""
                    }
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        ).select("_id");

        if (!updatedJob) {
            // The update definitively did not add the application.
            updateAttempted = false;

            return res.status(400).json({
                success: false,
                message: "You have already applied, or this job is closed or unavailable."
            });
        }

        applicationSaved = true;

        try {
            await Notification.create({
                recipient: job.recruiter,
                job: job._id,
                message: "A candidate applied to one of your jobs."
            });
        } catch (error) {
            console.error("Could not create recruiter notification:", error);
        }

        return res.status(200).json({
            success: true,
            message: "Job applied successfully."
        });
    } catch (error) {
        console.error("Application error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit your application."
        });
    } finally {
        // If the update outcome is uncertain, keep the file for reconciliation.
        if (resumeId && !applicationSaved && !updateAttempted) {
            try {
                const { default: mongoose } = await import("mongoose");

                await getResumeBucket().delete(
                    new mongoose.Types.ObjectId(resumeId)
                );
            } catch (error) {
                console.error("Could not remove uploaded resume:", error);
            }
        }
    }
};