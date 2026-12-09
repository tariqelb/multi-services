// backend/apps/restaurant/controllers/portfolio/portfolioController.js
//
// Portfolio of a restaurant: projects and work done (articles with photos and
// YouTube videos, up to 20). Shared logic: main/services/portfolio.js.

import RestaurantPortfolioItem from "../../models/RestaurantPortfolioItem.js";
import User from "../../../main/models/User.js";
import { createImageUpload } from "../../../main/middleware/imageUpload.js";
import { PORTFOLIO_MAX_IMAGES, createPortfolio } from "../../../main/services/portfolio.js";

export const portfolioImages = createImageUpload({
    folder: "multi-services/restaurant-portfolio",
    maxFiles: PORTFOLIO_MAX_IMAGES,
});

export const portfolio = createPortfolio({
    Model: RestaurantPortfolioItem,
    images: portfolioImages,
    service: "restaurant",
    UserModel: User,
});
