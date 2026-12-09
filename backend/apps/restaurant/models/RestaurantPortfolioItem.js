// backend/apps/restaurant/models/RestaurantPortfolioItem.js
//
// Portfolio of a restaurant: articles with photos and YouTube videos (the
// kitchen, events, special dishes). Same shape as the other portfolios, own
// collection (see main/services/portfolio.js).

import mongoose from "mongoose";

import { buildPortfolioSchema } from "../../main/services/portfolio.js";

const RestaurantPortfolioItem =
    mongoose.models.RestaurantPortfolioItem || mongoose.model("RestaurantPortfolioItem", buildPortfolioSchema(), "restaurant_portfolio_items");

export default RestaurantPortfolioItem;
