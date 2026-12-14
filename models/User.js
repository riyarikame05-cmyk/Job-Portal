import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true
        },

        passwordResetToken: {
            type: String,
            default: undefined
        },

        passwordResetExpires: {
            type: Date,
            default: undefined
        },

        tokenVersion: {
            type: Number,
            default: 0
        },

        role: {
            type: String,
            enum: ["Recruiter", "Job Seeker"],
            default: "Job Seeker"
        },

        phone: {
            type: String,
            default: "",
            trim: true,
            maxlength: 30
        },

        skills: {
            type: [String],
            default: []
        },

        companyName: {
            type: String,
            default: "",
            trim: true,
            maxlength: 100
        },

        companyWebsite: {
            type: String,
            default: "",
            trim: true,
            maxlength: 2048
        },

        companyDescription: {
            type: String,
            default: "",
            trim: true,
            maxlength: 2000
        },

        appliedJobs: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Job"
            }
        ],

        savedJobs: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Job"
            }
        ]
    },
    { timestamps: true }
);

export default mongoose.model("User", userSchema);