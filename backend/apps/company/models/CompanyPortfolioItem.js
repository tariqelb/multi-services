// backend/apps/company/models/CompanyPortfolioItem.js
//
// Work of a company: projects with photos and YouTube videos.
// Same shape as the other portfolios, own collection (see main/services/portfolio.js).

import mongoose from "mongoose";

import { buildPortfolioSchema } from "../../main/services/portfolio.js";

const CompanyPortfolioItem =
    mongoose.models.CompanyPortfolioItem || mongoose.model("CompanyPortfolioItem", buildPortfolioSchema(), "company_portfolio_items");

export default CompanyPortfolioItem;
