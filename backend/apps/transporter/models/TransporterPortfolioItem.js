// backend/apps/transporter/models/TransporterPortfolioItem.js
//
// Articles (with photos) and YouTube videos of a transporter.
// Same shape as the other portfolios, own collection (see main/services/portfolio.js).

import mongoose from "mongoose";

import { buildPortfolioSchema } from "../../main/services/portfolio.js";

const TransporterPortfolioItem =
    mongoose.models.TransporterPortfolioItem ||
    mongoose.model("TransporterPortfolioItem", buildPortfolioSchema(), "transporter_portfolio_items");

export default TransporterPortfolioItem;
