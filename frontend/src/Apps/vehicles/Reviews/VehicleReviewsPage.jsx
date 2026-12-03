// src/Apps/vehicles/Reviews/VehicleReviewsPage.jsx
//
// /vehicles/reviews — the shared Reviews page (best providers, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function VehicleReviewsPage() {
    return <ServiceReviewsPage service="vehicles" />;
}
