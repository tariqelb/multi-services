// backend/apps/courier/models/CourierPortfolioItem.js
//
// Articles (with photos) and YouTube videos of a courier.
// Same shape as the other portfolios, own collection (see main/services/portfolio.js).

import mongoose from "mongoose";

import { buildPortfolioSchema } from "../../main/services/portfolio.js";

const CourierPortfolioItem =
    mongoose.models.CourierPortfolioItem ||
    mongoose.model("CourierPortfolioItem", buildPortfolioSchema(), "courier_portfolio_items");

export default CourierPortfolioItem;
