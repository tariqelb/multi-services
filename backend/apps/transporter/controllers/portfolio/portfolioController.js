// backend/apps/transporter/controllers/portfolio/portfolioController.js
//
// Portfolio of a transporter: past moves, the vehicle, the equipment
// (articles with photos and YouTube videos, up to 20). Shared logic: main/services/portfolio.js.

import TransporterPortfolioItem from "../../models/TransporterPortfolioItem.js";
import User from "../../../main/models/User.js";
import { createImageUpload } from "../../../main/middleware/imageUpload.js";
import { PORTFOLIO_MAX_IMAGES, createPortfolio } from "../../../main/services/portfolio.js";

export const portfolioImages = createImageUpload({
    folder: "multi-services/transporter-portfolio",
    maxFiles: PORTFOLIO_MAX_IMAGES,
});

export const portfolio = createPortfolio({
    Model: TransporterPortfolioItem,
    images: portfolioImages,
    service: "transporter",
    UserModel: User,
});
