// backend/apps/courier/models/CourierProfile.js
//
// A delivery man: on foot, by bike, scooter, motorbike, car or small van, he
// picks up and brings parcels, meals, groceries, documents... inside his city
// (and to nearby towns), and can buy for the client. One profile per user.
// His position (when he shares it, while available) is shown rounded on the map.

import mongoose from "mongoose";

import { CONTACT_PREFERENCES, SERVICE_AREAS, DELIVERY_EXTRAS, DELIVERY_SERVICES, VEHICLE_FEATURES, VEHICLE_TYPES } from "../utils/deliveryOptions.js";

const pointSchema = new mongoose.Schema({ lat: { type: Number, default: null }, lng: { type: Number, default: null } }, { _id: false });

const courierProfileSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        firstName: { type: String, required: true, trim: true },
        lastName: { type: String, default: "", trim: true },
        companyName: { type: String, default: "", trim: true }, // optional: his small delivery company
        bio: { type: String, default: "", maxlength: 800 },
        contactPreference: { type: String, enum: CONTACT_PREFERENCES, default: "both" },
        // Where and when he works
        baseCity: { type: String, required: true, trim: true, index: true },
        neighbourhoods: { type: [String], default: [] }, // none = the whole city
        serviceArea: { type: String, enum: SERVICE_AREAS, default: "city", index: true },
        intercityCities: { type: [String], default: [] }, // nearby towns he goes to (none = any)
        workDays: { type: [Number], default: [1, 2, 3, 4, 5, 6] }, // 0 = Sunday
        workFrom: { type: String, default: "09:00" },
        workTo: { type: String, default: "21:00" },
        // The vehicle
        vehicle: {
            type: { type: String, enum: VEHICLE_TYPES, default: "motorbike", index: true },
            make: { type: String, default: "", trim: true },
            model: { type: String, default: "", trim: true },
            capacityKg: { type: Number, default: 0, index: true }, // max weight he takes
            volumeL: { type: Number, default: null }, // box / bag size in litres
            features: { type: [{ type: String, enum: VEHICLE_FEATURES }], default: [] },
            plate: { type: String, default: "", trim: true }, // shown to the client of an accepted delivery only
        },
        images: { type: [{ path: String, filename: String, _id: false }], default: [] },
        // What he delivers, and what he does besides carrying.
        services: { type: [{ type: String, enum: DELIVERY_SERVICES }], default: [], index: true },
        extras: { type: [{ type: String, enum: DELIVERY_EXTRAS }], default: [] },
        maxAdvance: { type: Number, default: 0 }, // money he can advance for "buy for me"
        price: {
            from: { type: Number, default: null }, // starting price (MAD)
            perKm: { type: Number, default: null },
            night: { type: Number, default: null }, // extra at night
            urgent: { type: Number, default: null }, // extra when urgent
            // Optional extras (round 100): bigger loads and services that take more time.
            medium: { type: Number, default: null }, // extra for a medium load
            large: { type: Number, default: null }, // extra for a large load
            buyForMe: { type: Number, default: null }, // extra for "buy for me"
            waitAndReturn: { type: Number, default: null }, // extra for "wait and return"
        },
        // Available now (switches itself off after a few hours) and his position.
        available: { type: Boolean, default: false, index: true },
        availableAt: { type: Date, default: null },
        shareLocation: { type: Boolean, default: true },
        location: { type: pointSchema, default: () => ({}) },
        locationUpdatedAt: { type: Date, default: null },
        alerts: {
            requests: { type: Boolean, default: true },
            sound: { type: Boolean, default: true },
            whatsapp: { type: Boolean, default: false },
        },
        lastExternalAlertAt: { type: Date, default: null },
        status: { type: String, enum: ["active", "hidden", "blocked"], default: "active", index: true },
        completedJobs: { type: Number, default: 0 },
        views: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "courier_profiles" }
);

courierProfileSchema.index({ status: 1, baseCity: 1, available: -1 });
courierProfileSchema.index({ "location.lat": 1, "location.lng": 1 });

export default mongoose.models.CourierProfile || mongoose.model("CourierProfile", courierProfileSchema);
