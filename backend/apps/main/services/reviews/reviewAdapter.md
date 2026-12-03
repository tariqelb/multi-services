# Shared reviews: what a service registers

Main never imports a service. Each service gives the review system what it
needs in `registerService(name, { ..., reviews: adapter })`
(`main/services/serviceRegistry.js`). All the functions are async.

```js
reviews: {
    // Reviews page of the service (links of notifications, "To review").
    path: "/driver/reviews",

    // Can this user receive profile reviews here (published profile, listings...)?
    isProvider: async (userId) => true,

    // Public page of a provider ("" when none).
    profileLink: async (userId) => "/driver/665...",

    // Reviews page "Best": people searchable by name, and Map(userId -> public profile id).
    publisherIds: async () => [userId, ...],
    profileIds: async (userIds) => new Map(),

    // Were the client and the provider in contact (call, request, chat, ride)?
    // A client writes a profile review only after a contact or a deal.
    interacted: async (clientId, providerId) => true,

    // Services with their own deals (taxi rides and trips, transports):
    // can reviewerId rate this deal now? null = no.
    dealSubject: async ({ type, id, reviewerId, body }) => ({
        reviewedUser, role: "provider" | "client", title, link, endedAt,
        after: async () => {},          // e.g. mark the ride "rated"
    }),

    // Their finished deals that this user may still rate ("To review").
    pendingDeals: async (userId, { since }) => [
        { subject: { type, id, title, link }, reviewedUser, role, endedAt },
    ],

    // Services without bookings (property, vehicles, daily worker):
    // what a client says he rented, bought or hired (main/models/ServiceDeal.js).
    dealItem: async ({ itemType, itemId, clientId }) => ({
        providerId, title, link, kinds: ["rent", "sale"], autoConfirm: false,
    }),
}
```

Ratings everywhere come from `main/services/reviews/reviewCore.js`
(`ratingsMap`, `ratingSummary`, `scopedReviews`). Old per-service review
collections are copied once by `npm run migrate:reviews` (also run at start,
see `reviewMigration.js`).
