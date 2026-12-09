// backend/apps/company/controllers/portfolio/portfolioController.js
//
// Portfolio of a company: projects and work done (articles with photos and
// YouTube videos, up to 20). Shared logic: main/services/portfolio.js.

import CompanyPortfolioItem from "../../models/CompanyPortfolioItem.js";
import User from "../../../main/models/User.js";
import { createImageUpload } from "../../../main/middleware/imageUpload.js";
import { PORTFOLIO_MAX_IMAGES, createPortfolio } from "../../../main/services/portfolio.js";

export const portfolioImages = createImageUpload({
    folder: "multi-services/company-portfolio",
    maxFiles: PORTFOLIO_MAX_IMAGES,
});

export const portfolio = createPortfolio({
    Model: CompanyPortfolioItem,
    images: portfolioImages,
    service: "company",
    UserModel: User,
});
