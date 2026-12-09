// backend/apps/restaurant/models/RestaurantProfile.js
//
// A snack or restaurant page: who they are (logo, cover, description, kind,
// cuisines, average price), how clients eat (on site, take away, delivery),
// where (address, optional pin on the map, opening hours), the menu (sections
// of dishes with prices, sizes, photo, "sold out"), the contacts shown or
// hidden and the social media. One page per owner account.

import mongoose from "mongoose";

import { CUISINES, PAYMENTS, PROFILE_STATUSES, RESTAURANT_KINDS, SOCIAL_NETWORKS } from "../utils/restaurantOptions.js";
import { normalize } from "../../main/utils/businessPage.js";

const image = { type: { path: String, filename: String, _id: false }, default: null };

const dishSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    price: { type: Number, default: null }, // the lowest price when there are sizes
    sizes: { type: [{ name: String, price: Number, _id: false }], default: [] },
    photo: image,
    available: { type: Boolean, default: true }, // false = sold out today
});

const sectionSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    dishes: { type: [dishSchema], default: [] },
});

const restaurantProfileSchema = new mongoose.Schema(
    {
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        name: { type: String, required: true, trim: true },
        kind: { type: String, enum: RESTAURANT_KINDS, default: "restaurant" },
        cuisines: { type: [{ type: String, enum: CUISINES }], default: [] },
        tagline: { type: String, default: "", trim: true },
        description: { type: String, default: "" },
        avgPrice: { type: Number, default: null }, // per person, MAD
        services: {
            dineIn: { type: Boolean, default: false },
            takeaway: { type: Boolean, default: false },
            delivery: { type: Boolean, default: false },
        },
        delivery: {
            fee: { type: Number, default: null },
            minOrder: { type: Number, default: null },
            area: { type: String, default: "" },
        },
        payments: { type: [{ type: String, enum: PAYMENTS }], default: [] },
        city: { type: String, required: true, trim: true, index: true },
        address: { type: String, default: "", trim: true },
        lat: { type: Number, default: null }, // optional: the pin on the map
        lng: { type: Number, default: null },
        hours: { type: [{ day: Number, open: String, close: String, _id: false }], default: [] },
        website: { type: String, default: "" },
        email: { type: String, default: "" },
        businessPhone: { type: String, default: "" },
        socials: Object.fromEntries(SOCIAL_NETWORKS.map((key) => [key, { type: String, default: "" }])),
        contactVisibility: {
            phone: { type: Boolean, default: true },
            whatsapp: { type: Boolean, default: true },
            email: { type: Boolean, default: true },
        },
        logo: image,
        cover: image,
        images: { type: [{ path: String, filename: String, _id: false }], default: [] },
        menu: { type: [sectionSchema], default: [] },
        dishCount: { type: Number, default: 0 },
        status: { type: String, enum: PROFILE_STATUSES, default: "active", index: true },
        views: { type: Number, default: 0 },
        contactClicks: { type: Number, default: 0 },
        searchText: { type: String, default: "" },
    },
    { timestamps: true, collection: "restaurant_profiles" }
);

restaurantProfileSchema.index({ status: 1, city: 1, updatedAt: -1 });
restaurantProfileSchema.index({ lat: 1, lng: 1 });

// Word search: name, kind, cuisines, menu sections and dishes, city, address.
restaurantProfileSchema.pre("save", function buildSearch() {
    const dishes = (this.menu || []).flatMap((section) => [section.name, ...(section.dishes || []).map((dish) => dish.name)]);
    this.dishCount = (this.menu || []).reduce((sum, section) => sum + (section.dishes || []).length, 0);
    this.searchText = normalize([this.name, this.tagline, this.kind, ...(this.cuisines || []), ...dishes, this.city, this.address].join(" "));
});

export default mongoose.models.RestaurantProfile || mongoose.model("RestaurantProfile", restaurantProfileSchema);
