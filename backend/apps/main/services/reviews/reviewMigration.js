// backend/apps/main/services/reviews/reviewMigration.js
//
// Copies the reviews of the old per-service collections into the shared one
// (user_reviews). Safe to run again: each old review is copied once (its id is
// kept in legacy.{source,id}). The old collections are not changed.
//   reviews              (property)    -> profile reviews of the publisher
//   vehiclereviews       (vehicles)    -> profile reviews
//   worker_reviews       (workers)     -> profile reviews
//   driver_reviews       (driver)      -> ride / trip reviews, both sides
//   transporter_reviews  (transporter) -> transport reviews, both sides
// Run by `npm run migrate:reviews`, and at start (REVIEWS_AUTO_MIGRATE=false to skip).

export const LEGACY_SOURCES = [
    { source: "reviews", service: "property" },
    { source: "vehiclereviews", service: "vehicles" },
    { source: "worker_reviews", service: "workers" },
    { source: "driver_reviews", service: "driver" },
    { source: "transporter_reviews", service: "transporter" },
];

/** The shared review of one old review (pure, tested), or null when unusable. */
export function legacyToUserReview(doc, { source, service }) {
    if (!doc?._id || !doc.reviewer || !doc.reviewedUser) return null;
    const rating = Math.round(Number(doc.rating));
    if (!(rating >= 1 && rating <= 5)) return null;
    const base = {
        service,
        reviewer: doc.reviewer,
        reviewedUser: doc.reviewedUser,
        rating,
        comment: String(doc.comment || "").slice(0, 1000),
        status: "visible",
        reports: [],
        reportCount: 0,
        reply: { text: "", at: null },
        editedAt: null,
        legacy: { source, id: doc._id },
        createdAt: doc.createdAt || new Date(),
        updatedAt: doc.updatedAt || doc.createdAt || new Date(),
    };
    if (service === "driver") {
        const subject = doc.rideId ? { type: "ride", id: doc.rideId } : doc.tripId ? { type: "trip", id: doc.tripId } : null;
        if (!subject) return null;
        return {
            ...base,
            kind: "deal",
            role: doc.role === "client" ? "client" : "provider",
            subject: { ...subject, title: "", link: subject.type === "ride" ? `/driver/rides/${subject.id}` : `/driver/trips/${subject.id}` },
        };
    }
    if (service === "transporter") {
        if (!doc.requestId) return null;
        return {
            ...base,
            kind: "deal",
            role: doc.role === "client" ? "client" : "provider",
            subject: { type: "transport", id: doc.requestId, title: "", link: `/transporter/requests/${doc.requestId}` },
        };
    }
    return { ...base, kind: "profile", role: "provider", subject: { type: null, id: null, title: "", link: "" } };
}

/**
 * Copy every old review not copied yet. db: a MongoDB Db (mongoose.connection.db).
 * -> { property: { read, copied }, ... }
 */
export async function migrateLegacyReviews(db, { log = console.log } = {}) {
    const names = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((collection) => collection.name));
    const target = db.collection("user_reviews");
    const result = {};
    for (const entry of LEGACY_SOURCES) {
        if (!names.has(entry.source)) continue;
        let read = 0;
        let copied = 0;
        for await (const doc of db.collection(entry.source).find({})) {
            read += 1;
            const review = legacyToUserReview(doc, entry);
            if (!review) continue;
            try {
                const done = await target.updateOne({ "legacy.source": entry.source, "legacy.id": doc._id }, { $setOnInsert: review }, { upsert: true });
                if (done.upsertedCount) copied += 1;
            } catch (error) {
                // Already reviewed (same person, same profile or ride): keep the existing one.
                if (error?.code !== 11000) throw error;
            }
        }
        result[entry.service] = { read, copied };
        if (copied) log(`[Reviews] ${entry.source}: ${copied} copied (${read} read).`);
    }
    return result;
}
