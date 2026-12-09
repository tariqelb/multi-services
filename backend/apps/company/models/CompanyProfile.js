// backend/apps/company/models/CompanyProfile.js
//
// A company or agency page: who they are (logo, cover, description, kind,
// category), their services (with an optional price), where they are
// (addresses, each one optionally on the map, opening hours), how to reach
// them (each contact shown or hidden), their social media, and the optional
// "Verified business" check (ICE / RC). One page per owner account.

import mongoose from "mongoose";

import { COMPANY_CATEGORIES, COMPANY_KINDS, LANGUAGES, PRICE_TYPES, PROFILE_STATUSES, SERVICE_AREAS, SOCIAL_NETWORKS, TEAM_SIZES, VERIFICATION_STATUSES } from "../utils/companyOptions.js";
import { normalize } from "../utils/companyValidation.js";

const image = { type: { path: String, filename: String, _id: false }, default: null };

const hoursSchema = new mongoose.Schema({ day: Number, open: String, close: String }, { _id: false });

const branchSchema = new mongoose.Schema(
    {
        name: { type: String, default: "", trim: true },
        city: { type: String, required: true, trim: true },
        address: { type: String, default: "", trim: true },
        lat: { type: Number, default: null }, // optional: the pin on the map
        lng: { type: Number, default: null },
        phone: { type: String, default: "", trim: true },
        hours: { type: [hoursSchema], default: [] },
        main: { type: Boolean, default: false },
    },
    { _id: false }
);

const serviceSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    priceType: { type: String, enum: PRICE_TYPES, default: "quote" },
    price: { type: Number, default: null },
});

const companyProfileSchema = new mongoose.Schema(
    {
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        name: { type: String, required: true, trim: true },
        kind: { type: String, enum: COMPANY_KINDS, default: "company" },
        category: { type: String, enum: COMPANY_CATEGORIES, required: true, index: true },
        subServices: { type: [String], default: [] },
        tagline: { type: String, default: "", trim: true },
        description: { type: String, default: "" },
        foundedYear: { type: Number, default: null },
        teamSize: { type: String, enum: [...TEAM_SIZES, ""], default: "" },
        languages: { type: [{ type: String, enum: LANGUAGES }], default: [] },
        serviceArea: { type: String, enum: SERVICE_AREAS, default: "city" },
        serviceCities: { type: [String], default: [] },
        baseCity: { type: String, required: true, trim: true, index: true },
        website: { type: String, default: "" },
        email: { type: String, default: "" },
        businessPhone: { type: String, default: "" },
        socials: Object.fromEntries(SOCIAL_NETWORKS.map((key) => [key, { type: String, default: "" }])),
        // Shown or hidden on the page.
        contactVisibility: {
            phone: { type: Boolean, default: true },
            whatsapp: { type: Boolean, default: true },
            email: { type: Boolean, default: true },
        },
        logo: image,
        cover: image,
        images: { type: [{ path: String, filename: String, _id: false }], default: [] },
        branches: { type: [branchSchema], default: [] },
        services: { type: [serviceSchema], default: [] },
        // "Verified business": optional. The numbers are never shown, only the badge.
        verification: {
            status: { type: String, enum: VERIFICATION_STATUSES, default: "none", index: true },
            ice: { type: String, default: "" },
            rc: { type: String, default: "" },
            legalName: { type: String, default: "" },
            document: image,
            note: { type: String, default: "" }, // the team's reason when rejected
            requestedAt: { type: Date, default: null },
            checkedAt: { type: Date, default: null },
        },
        status: { type: String, enum: PROFILE_STATUSES, default: "active", index: true },
        views: { type: Number, default: 0 },
        contactClicks: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "company_profiles" }
);

companyProfileSchema.index({ status: 1, category: 1, baseCity: 1, updatedAt: -1 });
companyProfileSchema.index({ "branches.lat": 1, "branches.lng": 1 });

// Word search: name, category, specialities, services, cities.
companyProfileSchema.pre("save", function buildSearch() {
    this.searchText = normalize(
        [
            this.name,
            this.tagline,
            this.category,
            ...(this.subServices || []),
            ...(this.services || []).map((service) => `${service.title} ${service.description || ""}`),
            this.baseCity,
            ...(this.serviceCities || []),
            ...(this.branches || []).map((branch) => `${branch.city} ${branch.address}`),
        ].join(" ")
    );
});

export default mongoose.models.CompanyProfile || mongoose.model("CompanyProfile", companyProfileSchema);
