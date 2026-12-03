// src/Apps/Property/Reviews/ReviewsRankingPage.jsx
//
// /reviews — the shared Reviews page (best providers, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function ReviewsRankingPage() {
    return <ServiceReviewsPage service="property" />;
}
