// backend/apps/driver/utils/driverOptions.js
// Choices and limits of the Driver (taxi) service.

// Where a taxi driver works: inside his city, from his city to other cities, or both.
export const SERVICE_AREAS = ["city", "intercity", "both"];
export const LANGUAGES = ["ar", "fr", "en", "es", "amazigh"];
export const CAR_COLORS = ["white", "beige", "red", "blue", "black", "grey", "silver", "green", "yellow", "other"];
export const CONTACT_PREFERENCES = ["both", "call", "whatsapp"];

// A ride request: a taxi inside the city, or a taxi from one city to another.
export const RIDE_KINDS = ["city", "intercity"];
export const RIDE_WHEN = ["now", "scheduled"];
// What the client asks: a taxi ride, or a parcel carried by a taxi going that way.
export const RIDE_SERVICES = ["ride", "parcel"];
export const PARCEL_SIZES = ["small", "medium", "large"]; // envelope / shoe box, a bag, a big box

// Request: waiting for offers -> a driver chosen (accepted) -> ... or closed.
export const REQUEST_STATUSES = ["open", "accepted", "expired", "cancelled"];
// Ride after the client accepted an offer.
export const RIDE_STATUSES = ["accepted", "onTheWay", "arrived", "started", "completed", "cancelled"];
// What the driver may move the ride to, from each status.
export const RIDE_NEXT = {
    accepted: ["onTheWay", "arrived", "started"],
    onTheWay: ["arrived", "started"],
    arrived: ["started"],
    started: ["completed"],
};
export const OFFER_STATUSES = ["pending", "accepted", "declined", "withdrawn", "expired"];
export const CANCEL_REASONS = ["changedMind", "foundOther", "tooLong", "driverLate", "clientAbsent", "priceIssue", "carProblem", "other"];

// Shared trips: a driver posts "Agadir -> Marrakech, Tuesday 9:00, 4 places".
export const TRIP_STATUSES = ["open", "full", "departed", "completed", "cancelled"];

export const LIMITS = {
    nearbyKm: 5, // city rides: drivers within this distance of the pickup (when both places are known)
    nowExpiryMinutes: 10, // "now" requests wait this long for offers
    scheduledCloseMinutes: 15, // scheduled requests close this long before their time
    maxScheduleDays: 14,
    minScheduleMinutes: 30,
    maxPassengers: 6,
    maxSeats: 8,
    maxPrice: 20000,
    maxEtaMinutes: 240,
    maxCarImages: 4,
    maxIntercityCities: 20,
    onlineStaleHours: 12, // "online" drivers not seen for this long are shown offline
    externalAlertMinutes: 5, // at most one WhatsApp / SMS alert per driver in this time
    reminderMinutes: 30, // scheduled rides: reminder to the driver and the client before the time
    locationFreshMinutes: 3, // live position older than this is not shown
    driverLocationFreshMinutes: 30,
    nearAlertMeters: 500, // "your taxi is less than 500 m away" // a driver's position older than this is not used to find nearby requests
    maxTripDays: 30,
    confirmAskHours: 12, // scheduled rides: the driver is asked to confirm this long before (or at once when booked later)
    messageMaxLength: 500,
    maxMessagesPerThread: 200,
    chatOpenHours: 24, // the client and the driver can still write this long after the ride
};
