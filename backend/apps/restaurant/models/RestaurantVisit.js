// backend/apps/restaurant/models/RestaurantVisit.js
//
// A signed-in client contacted a restaurant from its page (call, WhatsApp,
// email...). Orders are made outside the app, so the restaurant confirms
// "Served" on its list of clients; only then the client can rate it (one
// review per visit, through the shared reviews: deal type "visit").

import mongoose from "mongoose";

const restaurantVisitSchema = new mongoose.Schema(
    {
        restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: "RestaurantProfile", required: true, index: true },
        ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        channel: { type: String, default: "" }, // last way used: call, whatsapp, email, website, social
        contacts: { type: Number, default: 1 },
        contactedAt: { type: Date, default: Date.now },
        servedAt: { type: Date, default: null }, // confirmed by the restaurant
        dismissedAt: { type: Date, default: null }, // "not a client" for the restaurant
        rated: { type: Boolean, default: false },
    },
    { timestamps: true, collection: "restaurant_visits" }
);

restaurantVisitSchema.index({ restaurantId: 1, clientId: 1, servedAt: 1 });
restaurantVisitSchema.index({ clientId: 1, servedAt: -1 });

export default mongoose.models.RestaurantVisit || mongoose.model("RestaurantVisit", restaurantVisitSchema);
