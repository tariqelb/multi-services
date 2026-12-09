// src/Apps/Restaurants/Reviews/RestaurantReviewsPage.jsx
//
// /restaurants/reviews — the shared Reviews page (best restaurants, my reviews,
// visits to rate). See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function RestaurantReviewsPage() {
    return <ServiceReviewsPage service="restaurant" />;
}
