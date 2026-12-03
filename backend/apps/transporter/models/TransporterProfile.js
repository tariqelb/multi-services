// backend/apps/transporter/models/TransporterProfile.js
//
// A transporter: a person with a vehicle (tricycle ... big truck) who moves
// luggage, furniture and goods, inside his city or from city to city.
// One profile per user. Clients see it in the list, on its page and next to
// each offer.

import mongoose from "mongoose";

import { CONTACT_PREFERENCES, PRICE_UNITS, SERVICE_AREAS, TRANSPORT_EXTRAS, TRANSPORT_SERVICES, VEHICLE_FEATURES, VEHICLE_TYPES } from "../utils/transportOptions.js";

const transporterProfileSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, default: "", trim: true },
        companyName: { type: String, default: "", trim: true }, // optional: his small company
        bio: { type: String, default: "", maxlength: 800 },
        contactPreference: { type: String, enum: CONTACT_PREFERENCES, default: "both" },
        // Where he works
        baseCity: { type: String, required: true, trim: true, index: true },
        serviceArea: { type: String, enum: SERVICE_AREAS, default: "city", index: true },
        intercityCities: { type: [String], default: [] }, // cities he goes to (none = any city)
        // The vehicle
        vehicle: {
            type: { type: String, enum: VEHICLE_TYPES, default: "van", index: true },
            make: { type: String, default: "", trim: true },
            model: { type: String, default: "", trim: true },
            year: { type: Number, default: null },
            capacityKg: { type: Number, default: 0, index: true },
            volumeM3: { type: Number, default: null },
            features: { type: [{ type: String, enum: VEHICLE_FEATURES }], default: [] },
            plate: { type: String, default: "", trim: true }, // shown to the client of an accepted job only
        },
        images: { type: [{ path: String, filename: String, _id: false }], default: [] },
        // What he moves, and what he does besides driving.
        services: { type: [{ type: String, enum: TRANSPORT_SERVICES }], default: [], index: true },
        extras: { type: [{ type: String, enum: TRANSPORT_EXTRAS }], default: [] },
        helpers: { type: Number, default: 0 }, // people who load with him
        price: {
            from: { type: Number, default: null }, // "from 150 MAD"
            unit: { type: String, enum: PRICE_UNITS, default: "trip" },
        },
        // Available now (switches itself off after a few hours).
        available: { type: Boolean, default: false, index: true },
        availableAt: { type: Date, default: null },
        // How he is alerted of new requests: app notification (+ sound on his
        // device), WhatsApp when the app is closed.
        alerts: {
            requests: { type: Boolean, default: true },
            sound: { type: Boolean, default: true },
            whatsapp: { type: Boolean, default: false },
        },
        lastExternalAlertAt: { type: Date, default: null },
        status: { type: String, enum: ["active", "hidden", "blocked"], default: "active", index: true }, // "blocked": by an admin
        completedJobs: { type: Number, default: 0 },
        views: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "transporter_profiles" }
);

transporterProfileSchema.index({ status: 1, baseCity: 1, available: -1 });

export default mongoose.models.TransporterProfile || mongoose.model("TransporterProfile", transporterProfileSchema);
