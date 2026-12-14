import { sendEmail } from "../utils/sendEmail.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import Job from "../models/Job.js";

import path from "node:path";
import { open, unlink } from "node:fs/promises";

// ================= CREATE JOB =================

export const createJob = async (req, res) => {
    try {
        const { title, company, location, salary, description } = req.body;

        if (!title || !company || !location || !salary || !description) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const job = await Job.create({
            title,
            company,
            location,
            salary,
            description,
            recruiter: req.user.id
        });

        return res.status(201).json({
            success: true,
            message: "Job created successfully",
            job
        });
    } catch (error) {
        console.error("Create job error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to create job"
        });
    }
};

// ================= GET ALL JOBS =================

export const getAllJobs = async (req, res) => {
    try {
        const jobs = await Job.find()
            .select("-applicants")
            .populate("recruiter", "name")
            .sort({ createdAt: -1 });

        return res.json({ success: true, jobs });
    } catch (error) {
        console.error("Load jobs error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load jobs"
        });
    }
};

// ================= UPDATE JOB =================

export const updateJob = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found"
            });
        }

        if (String(job.recruiter) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You can update only your own jobs"
            });
        }

        const updatedJob = await Job.findByIdAndUpdate(
            req.params.id,
            {
                title: req.body.title,
                company: req.body.company,
                location: req.body.location,
                salary: req.body.salary,
                description: req.body.description
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        return res.json({
            success: true,
            message: "Job updated successfully",
            job: updatedJob
        });
    } catch (error) {
        console.error("Update job error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update job"
        });
    }
};

// ================= DELETE JOB =================

export const deleteJob = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id);

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found"
            });
        }

        if (String(job.recruiter) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You can delete only your own jobs"
            });
        }

        await Job.findByIdAndDelete(req.params.id);

        return res.json({
            success: true,
            message: "Job deleted successfully"
        });
    } catch (error) {
        console.error("Delete job error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete job"
        });
    }
};

// ================= APPLY JOB =================
// Your current job routes use applyToActiveJob from
// jobStatusController.js. This export is retained for compatibility.

export const applyJob = async (req, res) => {
    const uploadedFile = req.file;
    let applicationSaved = false;

    try {
        if (!uploadedFile) {
            return res.status(400).json({
                success: false,
                message: "Please upload a PDF resume."
            });
        }

        const file = await open(uploadedFile.path, "r");

        try {
            const header = Buffer.alloc(5);
            const { bytesRead } = await file.read(header, 0, 5, 0);

            if (bytesRead !== 5 || header.toString("ascii") !== "%PDF-") {
                return res.status(400).json({
                    success: false,
                    message: "The uploaded file is not a valid PDF."
                });
            }
        } finally {
            await file.close();
        }

        const job = await Job.findById(req.params.id);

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

        const updatedJob = await Job.findOneAndUpdate(
            {
                _id: job._id,
                "applicants.userId": { $ne: req.user.id }
            },
            {
                $push: {
                    applicants: {
                        userId: req.user.id,
                        status: "Applied",
                        resume: uploadedFile.filename,
                        coverLetter: req.body?.coverLetter || ""
                    }
                }
            },
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!updatedJob) {
            return res.status(400).json({
                success: false,
                message: "You have already applied, or the job is unavailable."
            });
        }

        applicationSaved = true;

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
        if (uploadedFile && !applicationSaved) {
            try {
                await unlink(uploadedFile.path);
            } catch (error) {
                if (error.code !== "ENOENT") {
                    console.error("Could not remove uploaded file:", error);
                }
            }
        }
    }
};

// ================= GET JOB APPLICANTS =================

export const getApplicants = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id)
            .populate("applicants.userId", "name email");

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found"
            });
        }

        if (String(job.recruiter) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized"
            });
        }

        return res.json({
            success: true,
            applicants: job.applicants
        });
    } catch (error) {
        console.error("Get applicants error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load applicants"
        });
    }
};

// ================= UPDATE APPLICANT STATUS =================

export const updateApplicantStatus = async (req, res) => {
    try {
        const { jobId, userId } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "Applied",
            "Shortlisted",
            "Interview",
            "Selected",
            "Rejected"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application status"
            });
        }

        const job = await Job.findById(jobId);

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found"
            });
        }

        if (String(job.recruiter) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You can update only applicants for your own jobs"
            });
        }

        const applicant = job.applicants.find(
            item => String(item.userId) === String(userId)
        );

        if (!applicant) {
            return res.status(404).json({
                success: false,
                message: "Applicant not found"
            });
        }

        const previousStatus = applicant.status;

        applicant.status = status;
        await job.save();

        if (previousStatus !== status) {
            try {
                await Notification.create({
                    recipient: applicant.userId,
                    job: job._id,
                    message: `Your application for ${job.title} is now ${status}.`
                });
            } catch (error) {
                console.error(
                    "Could not create candidate notification:",
                    error.message
                );
            }

            try {
                const candidate = await User.findById(applicant.userId)
                    .select("name email")
                    .lean();

                if (candidate?.email) {
                    await sendEmail({
                        to: candidate.email,
                        subject: "Your application status has changed",
                        text:
                            `Hello ${candidate.name || "Candidate"},\n\n` +
                            `Your application for ${job.title} at ` +
                            `${job.company} is now: ${status}.\n\n` +
                            "Log in to CareerConnect to view your applications."
                    });
                }
            } catch (error) {
                console.error(
                    "Could not send application status email:",
                    error.message
                );
            }
        }

        return res.json({
            success: true,
            message: "Status updated successfully"
        });
    } catch (error) {
        console.error("Update applicant status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update applicant status"
        });
    }
};

// ================= MY APPLICATIONS =================

export const getMyApplications = async (req, res) => {
    try {
        const jobs = await Job.find({
            "applicants.userId": req.user.id
        }).lean();

        const applications = jobs.map(job => {
            const applicant = job.applicants.find(
                item => String(item.userId) === String(req.user.id)
            );

            return {
                _id: job._id,
                title: job.title,
                company: job.company,
                location: job.location,
                salary: job.salary,
                applicationStatus: applicant?.status || "Applied",
                appliedAt: applicant?.appliedAt
            };
        });

        return res.json({
            success: true,
            jobs: applications
        });
    } catch (error) {
        console.error("Load applications error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load applications"
        });
    }
};

// ================= GET RECRUITER'S JOBS =================

export const getRecruiterJobs = async (req, res) => {
    try {
        const jobs = await Job.find({ recruiter: req.user.id })
            .sort({ createdAt: -1 })
            .lean();

        const recruiterJobs = jobs.map(job => {
            const { applicants, ...jobDetails } = job;

            return {
                ...jobDetails,
                applicantCount: Array.isArray(applicants)
                    ? applicants.length
                    : 0
            };
        });

        return res.json({
            success: true,
            jobs: recruiterJobs
        });
    } catch (error) {
        console.error("Load recruiter jobs error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load your jobs"
        });
    }
};

// ================= DOWNLOAD APPLICANT RESUME =================

export const downloadResume = async (req, res) => {
    try {
        const { jobId, userId } = req.params;

        const job = await Job.findById(jobId);

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found"
            });
        }

        if (String(job.recruiter) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You cannot access this resume"
            });
        }

        const applicant = job.applicants.find(
            item => String(item.userId) === String(userId)
        );

        if (!applicant || !applicant.resume) {
            return res.status(404).json({
                success: false,
                message: "Resume not found"
            });
        }

        const filename = applicant.resume;

        if (!/^\d+\.pdf$/i.test(filename)) {
            return res.status(400).json({
                success: false,
                message: "Invalid resume filename"
            });
        }

        const filePath = path.resolve("uploads", filename);

        return res.download(filePath, "resume.pdf", error => {
            if (error) {
                console.error("Resume download error:", error.message);

                if (!res.headersSent) {
                    res.status(404).json({
                        success: false,
                        message: "Resume file is unavailable"
                    });
                } else {
                    res.destroy();
                }
            }
        });
    } catch (error) {
        console.error("Resume download error:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: "Unable to download resume"
            });
        }
    }
};

// ================= SAVED JOBS =================

export const getSavedJobs = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("savedJobs");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.json({
            success: true,
            savedJobs: user.savedJobs
        });
    } catch (error) {
        console.error("Load saved jobs error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load saved jobs."
        });
    }
};

export const saveJob = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id).select("_id");

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found."
            });
        }

        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $addToSet: { savedJobs: job._id } },
            { returnDocument: "after" }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.json({
            success: true,
            message: "Job saved."
        });
    } catch (error) {
        console.error("Save job error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save job."
        });
    }
};

export const unsaveJob = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $pull: { savedJobs: req.params.id } },
            { returnDocument: "after" }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.json({
            success: true,
            message: "Job removed from saved jobs."
        });
    } catch (error) {
        console.error("Unsave job error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to remove saved job."
        });
    }
};