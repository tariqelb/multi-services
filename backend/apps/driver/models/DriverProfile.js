// backend/apps/driver/models/DriverProfile.js
//
// Taxi driver profile: one per user. Clients see it in the drivers list,
// on the public profile page, and next to each price offer.

import mongoose from "mongoose";

import { CAR_COLORS, CONTACT_PREFERENCES, LANGUAGES, SERVICE_AREAS } from "../utils/driverOptions.js";

const pointSchema = new mongoose.Schema({ lat: { type: Number, default: null }, lng: { type: Number, default: null } }, { _id: false });

const driverProfileSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },

        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, default: "", trim: true },
        bio: { type: String, default: "", maxlength: 600 },
        languages: { type: [{ type: String, enum: LANGUAGES }], default: [] },
        contactPreference: { type: String, enum: CONTACT_PREFERENCES, default: "both" },

        // Where he works
        baseCity: { type: String, required: true, trim: true, index: true },
        serviceArea: { type: String, enum: SERVICE_AREAS, default: "city", index: true },
        // Cities he drives to from his city (intercity / both).
        intercityCities: { type: [String], default: [] },
        acceptsParcels: { type: Boolean, default: true }, // receives "send a parcel" requests

        // Taxi
        taxiNumber: { type: String, default: "", trim: true }, // number painted on the taxi
        car: {
            make: { type: String, default: "", trim: true },
            model: { type: String, default: "", trim: true },
            color: { type: String, enum: [...CAR_COLORS, ""], default: "" },
            year: { type: Number, default: null },
            seats: { type: Number, default: 4, min: 1, max: 8 },
            plate: { type: String, default: "", trim: true }, // shown to the client of an accepted ride only
            airConditioning: { type: Boolean, default: false },
        },
        carImages: { type: [{ path: String, filename: String, _id: false }], default: [] },

        // Online now (receives "now" requests). Position: optional, from the
        // driver's browser when he goes online; only used to find nearby drivers.
        online: { type: Boolean, default: false, index: true },
        lastSeenAt: { type: Date, default: null },
        location: { type: pointSchema, default: () => ({}) },
        locationUpdatedAt: { type: Date, default: null },

        // How the driver is alerted of new ride requests, besides the app
        // notification: sound on this device, WhatsApp, SMS (when available).
        alerts: {
            sound: { type: Boolean, default: true },
            whatsapp: { type: Boolean, default: false },
            sms: { type: Boolean, default: false },
            parcels: { type: Boolean, default: true }, // notification + ring tone for parcel requests
        },
        // My prices (private): suggest a price for each ride request (services/ridePricing.js).
        pricing: {
            perKm: { type: Number, default: null, min: 0, max: 100 }, // null: no suggestion
            pickupFee: { type: Number, default: 0, min: 0, max: 500 },
            minimum: { type: Number, default: 0, min: 0, max: 2000 },
            nightPercent: { type: Number, default: 0, min: 0, max: 200 }, // 22:00 - 06:00
        },
        lastExternalAlertAt: { type: Date, default: null }, // last WhatsApp / SMS alert (not more than one per few minutes)

        status: { type: String, enum: ["active", "hidden", "blocked"], default: "active", index: true }, // "blocked": by an admin (see TaxiBlock)
        completedRides: { type: Number, default: 0 },
        views: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "driver_profiles" }
);

driverProfileSchema.index({ status: 1, baseCity: 1, online: -1 });

export default mongoose.models.DriverProfile || mongoose.model("DriverProfile", driverProfileSchema);
