// src/Apps/Delivery/Reviews/CourierReviewsPage.jsx
//
// /delivery-man/reviews — the shared Reviews page (best providers, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function CourierReviewsPage() {
    return <ServiceReviewsPage service="courier" />;
}
