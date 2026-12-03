// backend/apps/driver/controllers/portfolio/portfolioController.js
//
// Portfolio of a taxi driver: his taxi, routes, certificates
// (articles with photos and YouTube videos, up to 20). Shared logic: main/services/portfolio.js.

import DriverPortfolioItem from "../../models/DriverPortfolioItem.js";
import User from "../../../main/models/User.js";
import { createImageUpload } from "../../../main/middleware/imageUpload.js";
import { PORTFOLIO_MAX_IMAGES, createPortfolio } from "../../../main/services/portfolio.js";

export const portfolioImages = createImageUpload({
    folder: "multi-services/driver-portfolio",
    maxFiles: PORTFOLIO_MAX_IMAGES,
});

export const portfolio = createPortfolio({
    Model: DriverPortfolioItem,
    images: portfolioImages,
    service: "driver",
    UserModel: User,
});
