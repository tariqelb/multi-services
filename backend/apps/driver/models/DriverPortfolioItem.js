// backend/apps/driver/models/DriverPortfolioItem.js
//
// Articles (with photos) and YouTube videos of a taxi driver.
// Same shape as the other portfolios, own collection (see main/services/portfolio.js).

import mongoose from "mongoose";

import { buildPortfolioSchema } from "../../main/services/portfolio.js";

const DriverPortfolioItem =
    mongoose.models.DriverPortfolioItem ||
    mongoose.model("DriverPortfolioItem", buildPortfolioSchema(), "driver_portfolio_items");

export default DriverPortfolioItem;
