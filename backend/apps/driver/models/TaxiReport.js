// backend/apps/driver/models/TaxiReport.js
// A user reports a taxi driver or a client (after a ride, from a profile or a
// shared trip). The admin reads them in Admin › Taxi Driver › Reports & blocking.

import mongoose from "mongoose";

export const REPORT_REASONS = {
    driver: ["dangerousDriving", "rude", "overcharged", "noShow", "carCondition", "harassment", "fakeProfile", "other"],
    client: ["noShow", "rude", "didNotPay", "harassment", "fakeRequest", "other"],
};
export const REPORT_STATUSES = ["open", "resolved", "dismissed"];

const taxiReportSchema = new mongoose.Schema(
    {
        reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        reportedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        role: { type: String, enum: ["driver", "client"], required: true }, // what the reported person was
        reason: { type: String, enum: [...new Set([...REPORT_REASONS.driver, ...REPORT_REASONS.client])], required: true },
        comment: { type: String, default: "", maxlength: 1000 },
        rideId: { type: mongoose.Schema.Types.ObjectId, ref: "RideRequest", default: null },
        tripId: { type: mongoose.Schema.Types.ObjectId, ref: "SharedTrip", default: null },
        status: { type: String, enum: REPORT_STATUSES, default: "open", index: true },
        adminNote: { type: String, default: "", maxlength: 1000 },
        handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        handledAt: { type: Date, default: null },
    },
    { timestamps: true, collection: "taxi_reports" }
);

taxiReportSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.TaxiReport || mongoose.model("TaxiReport", taxiReportSchema);
