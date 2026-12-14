import Job from "../models/Job.js";

// Only the recruiter who owns the job can view its applicants.
export const getApplicantProfiles = async (req, res) => {
    try {
        const job = await Job.findById(req.params.id)
            .select("recruiter applicants")
            .populate("applicants.userId", "name email phone skills");

        if (!job) {
            return res.status(404).json({
                success: false,
                message: "Job not found."
            });
        }

        if (String(job.recruiter) !== String(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You cannot view applicants for this job."
            });
        }

        return res.json({
            success: true,
            applicants: job.applicants
        });
    } catch (error) {
        console.error("Load applicants error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to load applicants."
        });
    }
};