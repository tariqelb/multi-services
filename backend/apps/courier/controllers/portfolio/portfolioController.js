// backend/apps/courier/controllers/portfolio/portfolioController.js
//
// Portfolio of a courier: past moves, the vehicle, the equipment
// (articles with photos and YouTube videos, up to 20). Shared logic: main/services/portfolio.js.

import CourierPortfolioItem from "../../models/CourierPortfolioItem.js";
import User from "../../../main/models/User.js";
import { createImageUpload } from "../../../main/middleware/imageUpload.js";
import { PORTFOLIO_MAX_IMAGES, createPortfolio } from "../../../main/services/portfolio.js";

export const portfolioImages = createImageUpload({
    folder: "multi-services/courier-portfolio",
    maxFiles: PORTFOLIO_MAX_IMAGES,
});

export const portfolio = createPortfolio({
    Model: CourierPortfolioItem,
    images: portfolioImages,
    service: "courier",
    UserModel: User,
});
