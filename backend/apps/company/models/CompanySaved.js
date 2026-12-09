// backend/apps/company/models/CompanySaved.js
// Companies a client saved for later.

import mongoose from "mongoose";

const companySavedSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: "CompanyProfile", required: true },
    },
    { timestamps: true, collection: "company_saved" }
);

companySavedSchema.index({ userId: 1, companyId: 1 }, { unique: true });
companySavedSchema.index({ createdAt: -1 });

export default mongoose.models.CompanySaved || mongoose.model("CompanySaved", companySavedSchema);
