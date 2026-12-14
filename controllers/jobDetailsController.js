import mongoose from "mongoose";
import Job from "../models/Job.js";

export const getJobCompany = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid job ID."
            });
        }

        const job = await Job.findById(req.params.id)
            .select("recruiter")
            .populate(
                "recruiter",
                "companyName companyWebsite companyDescription"
            )
            .lean();

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found."
            });
        }

        const recruiter = job.recruiter;

        return res.json({
            success: true,
            company: {
                name: recruiter?.companyName || "",
                website: recruiter?.companyWebsite || "",
                description: recruiter?.companyDescription || ""
            }
        });
    } catch (error) {
        console.error("Load job company error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load company details."
        });
    }
};