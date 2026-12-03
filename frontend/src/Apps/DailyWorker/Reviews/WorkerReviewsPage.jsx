// src/Apps/DailyWorker/Reviews/WorkerReviewsPage.jsx
//
// /daily-worker/reviews — the shared Reviews page (best providers, my reviews, to review).
// See src/Components/Reviews/ServiceReviewsPage.jsx.

import ServiceReviewsPage from "../../../Components/Reviews/ServiceReviewsPage";

export default function WorkerReviewsPage() {
    return <ServiceReviewsPage service="workers" />;
}
