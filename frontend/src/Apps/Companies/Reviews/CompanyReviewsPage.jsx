// src/Apps/Companies/Reviews/CompanyReviewsPage.jsx
//
// /services-companies/reviews — the shared Reviews page (best companies, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function CompanyReviewsPage() {
    return <ServiceReviewsPage service="company" />;
}
