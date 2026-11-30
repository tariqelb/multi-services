// backend/apps/vehicles/services/requests/requestImages.js
//
// Photos of the spare part a user is looking for ("I am looking for..."
// requests of the "part" kind): up to 5, on Cloudinary. Removed with the
// request (owner, admin, account deletion).

import { createImageUpload } from "../../../main/middleware/imageUpload.js";

export const MAX_REQUEST_IMAGES = 5;

export const requestImages = createImageUpload({ folder: "multi-services/vehicle-requests", maxFiles: MAX_REQUEST_IMAGES });

/** Photos are only kept for spare part requests. */
export const acceptsImages = (vehicleCategory) => vehicleCategory === "part";
