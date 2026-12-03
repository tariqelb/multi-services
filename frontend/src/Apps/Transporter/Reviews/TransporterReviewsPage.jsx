// src/Apps/Transporter/Reviews/TransporterReviewsPage.jsx
//
// /transporter/reviews — the shared Reviews page (best providers, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function TransporterReviewsPage() {
    return <ServiceReviewsPage service="transporter" />;
}
