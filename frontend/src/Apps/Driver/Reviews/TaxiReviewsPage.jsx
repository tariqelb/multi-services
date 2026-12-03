// src/Apps/Driver/Reviews/TaxiReviewsPage.jsx
//
// /driver/reviews — the shared Reviews page (best providers, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function TaxiReviewsPage() {
    return <ServiceReviewsPage service="driver" />;
}
