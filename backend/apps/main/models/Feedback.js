import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            // Messages from the public Contact page have no account.
            required: function requiredUser() {
                return this.type !== "contact";
            },
            default: null,
            index: true,
        },

        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },

        type: {
            type: String,
            enum: ["feedback", "bug", "user_report", "other", "contact"],
            required: true,
        },

        // Public Contact page only (visitors without an account).
        name: {
            type: String,
            trim: true,
            maxlength: 80,
            default: null,
        },

        phone: {
            type: String,
            trim: true,
            maxlength: 20,
            default: null,
        },

        // Contact page: "about" | "partnership" | "problem" | "other".
        topic: {
            type: String,
            trim: true,
            maxlength: 20,
            default: null,
        },

        subject: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150,
        },

        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 5000,
        },

        priority: {
            type: String,
            enum: ["low", "medium", "high"],
            default: "medium",
        },

        reportedUser: {
            type: String,
            trim: true,
            maxlength: 100,
            default: null,
        },

        pageUrl: {
            type: String,
            trim: true,
            maxlength: 2048,
            default: null,
        },

        status: {
            type: String,
            enum: ["open", "in_progress", "resolved", "closed"],
            default: "open",
            index: true,
        },
        attachments: [
            {
                originalName: {
                    type: String,
                    required: true,
                },

                filename: {
                    type: String,
                    required: true,
                },

                path: {
                    type: String,
                    required: true,
                },

                mimetype: {
                    type: String,
                    required: true,
                },

                size: {
                    type: Number,
                    required: true,
                },
            },
        ],
    },
    {
        timestamps: true,
    }
);

const Feedback = mongoose.model("Feedback", feedbackSchema);

export default Feedback;