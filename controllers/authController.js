import crypto from "node:crypto";
import { sendEmail } from "../utils/sendEmail.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const profileFields =
    "name email role phone skills companyName companyWebsite companyDescription";

function publicUser(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || "",
        skills: user.skills || [],
        companyName: user.companyName || "",
        companyWebsite: user.companyWebsite || "",
        companyDescription: user.companyDescription || ""
    };
}

// ================= REGISTER =================

export const register = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password ||
            !["Recruiter", "Job Seeker"].includes(role)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a name, email, password, and valid role."
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        if (await User.findOne({ email: normalizedEmail })) {
            return res.status(400).json({
                success: false,
                message: "Email already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role
        });

        return res.status(201).json({
            success: true,
            message: "Registration successful.",
            user: publicUser(user)
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: "Email already registered."
            });
        }

        console.error("Registration error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to register."
        });
    }
};

// ================= LOGIN =================

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        const token = jwt.sign(
            {
    id: user._id,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0
},
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.json({
            success: true,
            message: "Login successful.",
            token,
            user: publicUser(user)
        });
    } catch (error) {
        console.error("Login error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to log in."
        });
    }
};

// ================= GET PROFILE =================

export const getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select(profileFields);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        return res.json({
            success: true,
            user: publicUser(user)
        });
    } catch (error) {
        console.error("Get profile error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load profile."
        });
    }
};

// ================= UPDATE PROFILE =================

export const updateProfile = async (req, res) => {
    try {
        const { name, phone, skills } = req.body;

        if (
            typeof name !== "string" ||
            name.trim().length < 1 ||
            name.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Name must be between 1 and 100 characters."
            });
        }

        if (typeof phone !== "string" || phone.trim().length > 30) {
            return res.status(400).json({
                success: false,
                message: "Phone number must be 30 characters or fewer."
            });
        }

        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        user.name = name.trim();
        user.phone = phone.trim();

        if (user.role === "Job Seeker") {
            if (
                !Array.isArray(skills) ||
                skills.length > 20 ||
                skills.some(
                    skill =>
                        typeof skill !== "string" ||
                        !skill.trim() ||
                        skill.trim().length > 50
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Enter up to 20 skills, each up to 50 characters."
                });
            }

            user.skills = skills.map(skill => skill.trim());
        }

        if (user.role === "Recruiter") {
            const {
                companyName = "",
                companyWebsite = "",
                companyDescription = ""
            } = req.body;

            if (
                typeof companyName !== "string" ||
                companyName.trim().length > 100 ||
                typeof companyWebsite !== "string" ||
                companyWebsite.trim().length > 2048 ||
                typeof companyDescription !== "string" ||
                companyDescription.trim().length > 2000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please check the company field lengths."
                });
            }

            const website = companyWebsite.trim();

            if (website) {
                try {
                    const url = new URL(website);

                    if (!["http:", "https:"].includes(url.protocol)) {
                        throw new Error("Invalid protocol");
                    }
                } catch {
                    return res.status(400).json({
                        success: false,
                        message: "Enter a website starting with http:// or https://."
                    });
                }
            }

            user.companyName = companyName.trim();
            user.companyWebsite = website;
            user.companyDescription = companyDescription.trim();
        }

        await user.save();

        return res.json({
            success: true,
            message: "Profile updated successfully.",
            user: publicUser(user)
        });
    } catch (error) {
        console.error("Update profile error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update profile."
        });
    }
};

// ================= REQUEST PASSWORD RESET =================

export const forgotPassword = async (req, res) => {
    const genericMessage =
        "If an account exists for that email, a reset link has been sent.";

    try {
        const { email } = req.body;

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter your email address."
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        });

        if (!user) {
            console.log("Reset diagnostic: No matching user found.");

            return res.json({
                success: true,
                message: genericMessage
            });
        }

        const token = crypto.randomBytes(32).toString("hex");

        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        user.passwordResetToken = tokenHash;
        user.passwordResetExpires = new Date(
            Date.now() + 15 * 60 * 1000
        );

        await user.save();

        // Temporary diagnostic: does not print the token or email.
        const savedUser = await User.findById(user._id).select(
            "passwordResetToken passwordResetExpires"
        );

        console.log("Reset diagnostic:", {
            database: User.db.name,
            tokenFieldInSchema: Boolean(
                User.schema.path("passwordResetToken")
            ),
            expiryFieldInSchema: Boolean(
                User.schema.path("passwordResetExpires")
            ),
            tokenSaved: Boolean(savedUser?.passwordResetToken),
            expirySaved: Boolean(savedUser?.passwordResetExpires)
        });

        const resetUrl =
            `${process.env.FRONTEND_URL}/reset-password.html?token=${token}`;

        try {
            await sendEmail({
                to: user.email,
                subject: "Reset your CareerConnect password",
                text:
                    `Use this link to reset your password:\n\n${resetUrl}\n\n` +
                    "The link expires in 15 minutes and can be used once.\n" +
                    "If you didn't request this, you can ignore this email."
            });
        } catch (error) {
            console.error("Password reset email error:", error.message);

            await User.updateOne(
                {
                    _id: user._id,
                    passwordResetToken: tokenHash
                },
                {
                    $unset: {
                        passwordResetToken: "",
                        passwordResetExpires: ""
                    }
                }
            );
        }

        return res.json({
            success: true,
            message: genericMessage
        });
    } catch (error) {
        console.error("Forgot password error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to process the request. Please try again."
        });
    }
};


// ================= RESET PASSWORD =================

export const resetPassword = async (req, res) => {
    try {
        const { token, password } = req.body;

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/i.test(token) ||
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Provide a valid reset link and a password of at least " +
                    "8 characters and no more than 72 UTF-8 bytes."
            });
        }

        const tokenHash = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const hashedPassword = await bcrypt.hash(password, 10);

        // The token is consumed atomically, so it can only be used once.
        const user = await User.findOneAndUpdate(
            {
                passwordResetToken: tokenHash,
                passwordResetExpires: { $gt: new Date() }
            },
            {
                $set: { password: hashedPassword },
$inc: { tokenVersion: 1 },
$unset: {
                    passwordResetToken: "",
                    passwordResetExpires: ""
                }
            },
            { new: true }
        );

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Reset link is invalid or has expired."
            });
        }

        return res.json({
            success: true,
            message: "Password reset successful. You can now log in."
        });
    } catch (error) {
        console.error("Reset password error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to reset your password."
        });
    }
};