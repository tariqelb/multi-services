// backend/apps/restaurant/models/RestaurantSaved.js
// A restaurant a client keeps in "Saved restaurants".

import mongoose from "mongoose";

const restaurantSavedSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        restaurantId: { type: mongoose.Schema.Types.ObjectId, ref: "RestaurantProfile", required: true, index: true },
    },
    { timestamps: true, collection: "restaurant_saved" }
);

restaurantSavedSchema.index({ userId: 1, restaurantId: 1 }, { unique: true });

export default mongoose.models.RestaurantSaved || mongoose.model("RestaurantSaved", restaurantSavedSchema);
