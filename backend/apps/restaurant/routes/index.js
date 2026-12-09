// backend/apps/restaurant/routes/index.js
//
// Snacks & Restaurants. Mounted at /api/restaurant.
//   GET    /options                                   choices of the forms
//   /me ...                                           my page, logo, cover, menu, dish photos, visibility, clients, counters
//   GET    /restaurants | /restaurants/map | /restaurants/:id   directory, map, public page
//   POST   /restaurants/:id/contact                   counts a contact (remembers a signed-in client)
//   GET    /dishes                                    dish search
//   /saved ...                                        saved restaurants
//   /portfolio ...                                    articles with photos and videos
//   /admin ...                                        statistics, restaurants, portfolio

import { Router } from "express";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import optionalAuthMiddleware from "../../main/middleware/optionalAuthMiddleware.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { createRateLimiter, searchLimiter } from "../../main/middleware/rateLimit.js";
import { LIMITS } from "../utils/restaurantOptions.js";
import {
    brandImage,
    countContact,
    deleteMyRestaurant,
    dishImage,
    galleryImages,
    getMyRestaurant,
    getMySummary,
    getRestaurant,
    getRestaurantOptions,
    listRestaurantMap,
    listRestaurants,
    listSavedIds,
    saveMyMenu,
    saveMyRestaurant,
    searchDishes,
    setBrandImage,
    setDishPhoto,
    setMyVisibility,
    setSaved,
} from "../controllers/restaurantController.js";
import { listMyClients, markVisit } from "../controllers/visitController.js";
import { getRestaurantStatistics, listAdminRestaurants, setAdminRestaurantStatus } from "../controllers/admin/restaurantAdminController.js";
import { portfolio, portfolioImages } from "../controllers/portfolio/portfolioController.js";

const router = Router();

const contactLimiter = createRateLimiter({ name: "restaurant-contact", windowMs: 60 * 1000, max: 30, message: "Too many requests." });
const menuLimiter = createRateLimiter({ name: "restaurant-menu", windowMs: 60 * 1000, max: 30, key: (req) => req.user?.userId, message: "Too many changes. Please wait a moment." });

/** Multer errors as a 400 with a clear message. */
const withUpload = (upload, tooMany) => (req, res, next) =>
    upload.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message: error.code === "LIMIT_FILE_SIZE" ? "Each image can be up to 5 MB." : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE" ? tooMany : error.message,
                  errors: { images: error.message },
              })
            : next()
    );

router.get("/health", (req, res) => res.status(200).json({ success: true, service: "restaurant" }));
router.get("/options", getRestaurantOptions);

// My restaurant page.
router.get("/me", authMiddleware, getMyRestaurant);
router.put("/me", authMiddleware, withUpload(galleryImages, `Add up to ${LIMITS.maxImages} photos.`), saveMyRestaurant);
router.delete("/me", authMiddleware, deleteMyRestaurant);
router.put("/me/logo", authMiddleware, withUpload(brandImage, "One image."), setBrandImage("logo"));
router.put("/me/cover", authMiddleware, withUpload(brandImage, "One image."), setBrandImage("cover"));
router.put("/me/menu", authMiddleware, menuLimiter, saveMyMenu);
router.put("/me/menu/dishes/:dishId/photo", authMiddleware, menuLimiter, withUpload(dishImage, "One image."), setDishPhoto);
router.patch("/me/visibility", authMiddleware, setMyVisibility);
router.get("/me/summary", authMiddleware, getMySummary);
router.get("/me/clients", authMiddleware, listMyClients);
router.post("/me/clients/:visitId/served", authMiddleware, markVisit("served"));
router.post("/me/clients/:visitId/dismiss", authMiddleware, markVisit("dismiss"));

// Directory, map, dishes, public page.
router.get("/restaurants", searchLimiter, optionalAuthMiddleware, listRestaurants);
router.get("/restaurants/map", searchLimiter, optionalAuthMiddleware, listRestaurantMap);
router.get("/restaurants/:id", optionalAuthMiddleware, getRestaurant);
router.post("/restaurants/:id/contact", contactLimiter, optionalAuthMiddleware, countContact);
router.get("/dishes", searchLimiter, searchDishes);

// Saved restaurants.
router.get("/saved/ids", authMiddleware, listSavedIds);
router.put("/saved/:restaurantId", authMiddleware, setSaved);
router.delete("/saved/:restaurantId", authMiddleware, setSaved);

// Portfolio: articles with photos and YouTube videos (same rules as the other services).
const withPortfolioImages = withUpload(portfolioImages, "Too many photos.");
router.get("/portfolio/mine", authMiddleware, portfolio.getMine);
router.get("/portfolio/user/:userId", portfolio.getUserPortfolio);
router.post("/portfolio", authMiddleware, withPortfolioImages, portfolio.create);
router.put("/portfolio/:id", authMiddleware, withPortfolioImages, portfolio.update);
router.delete("/portfolio/:id", authMiddleware, portfolio.remove);

// Admin.
const statistics = [authMiddleware, adminAccess("restaurantStatistics")];
const moderation = [authMiddleware, adminAccess("restaurantModeration")];
router.get("/admin/statistics/:section", ...statistics, getRestaurantStatistics);
router.get("/admin/restaurants", ...moderation, listAdminRestaurants);
router.patch("/admin/restaurants/:id", ...moderation, setAdminRestaurantStatus);
router.get("/admin/portfolio", ...moderation, portfolio.adminList);
router.delete("/admin/portfolio/:id", ...moderation, portfolio.adminDelete);

export default router;
