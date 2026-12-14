import mongoose from "mongoose";

const applicantSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    status: {
        type: String,
        enum: [
            "Applied",
            "Shortlisted",
            "Interview",
            "Selected",
            "Rejected"
        ],
        default: "Applied"
    },

    resume: {
        type: String,
        default: ""
    },

    coverLetter: {
        type: String,
        default: ""
    },

    appliedAt: {
        type: Date,
        default: Date.now
    }

});

const jobSchema = new mongoose.Schema(
{
    title:{
        type:String,
        required:true,
        trim:true
    },

    company:{
        type:String,
        required:true,
        trim:true
    },

    location:{
        type:String,
        required:true,
        trim:true
    },

    salary:{
        type:String,
        required:true
    },

    description:{
        type:String,
        required:true
    },

    recruiter:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"User",
        required:true
    },

    applicants:{
        type:[applicantSchema],
        default:[]
    },

    savedBy:[
        {
            type:mongoose.Schema.Types.ObjectId,
            ref:"User"
        }
    ],

    status:{
        type:String,
        enum:["Active","Closed"],
        default:"Active"
    }

},
{
    timestamps:true
});

export default mongoose.model("Job",jobSchema);