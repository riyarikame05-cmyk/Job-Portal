import express from "express";
import upload from "../middleware/uploadMiddleware.js";

import {
    createJob,
    getAllJobs,
    getRecruiterJobs,
    updateJob,
    deleteJob,
    getSavedJobs,
    saveJob,
    unsaveJob,
    updateApplicantStatus,
    getMyApplications,
    downloadResume
} from "../controllers/jobController.js";

import {
    getApplicantProfiles
} from "../controllers/applicantsController.js";

import {
    updateJobStatus,
    applyToActiveJob
} from "../controllers/jobStatusController.js";

import {
    getJobCompany
} from "../controllers/jobDetailsController.js";

import {
    verifyToken,
    recruiterOnly
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", verifyToken, recruiterOnly, createJob);
router.get("/", getAllJobs);

router.get(
    "/recruiter/mine",
    verifyToken,
    recruiterOnly,
    getRecruiterJobs
);

router.get("/my/applications", verifyToken, getMyApplications);
router.get("/my/saved", verifyToken, getSavedJobs);

// Public company details for a job
router.get("/:id/company", getJobCompany);

router.put("/:id/save", verifyToken, saveJob);
router.delete("/:id/save", verifyToken, unsaveJob);

router.put(
    "/:id/status",
    verifyToken,
    recruiterOnly,
    updateJobStatus
);

router.post(
    "/:id/apply",
    verifyToken,
    (req, res, next) => {
        upload.single("resume")(req, res, error => {
            if (error) {
                return res.status(400).json({
                    success: false,
                    message: error.code === "LIMIT_FILE_SIZE"
                        ? "Your resume must be 4 MB or smaller."
                        : error.message
                });
            }

            next();
        });
    },
    applyToActiveJob
);

router.get(
    "/:id/applicants",
    verifyToken,
    recruiterOnly,
    getApplicantProfiles
);

router.get(
    "/:jobId/applicants/:userId/resume",
    verifyToken,
    recruiterOnly,
    downloadResume
);

router.put(
    "/:jobId/applicants/:userId",
    verifyToken,
    recruiterOnly,
    updateApplicantStatus
);

router.put("/:id", verifyToken, recruiterOnly, updateJob);
router.delete("/:id", verifyToken, recruiterOnly, deleteJob);

export default router;