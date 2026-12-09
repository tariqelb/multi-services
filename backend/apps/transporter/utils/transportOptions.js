// backend/apps/transporter/utils/transportOptions.js
// Choices and limits of the Transporter service (luggage, furniture and goods
// moved by a vehicle owner, inside a city or from city to city).

// Vehicles, from the smallest to the biggest. Default capacities (kg) in the frontend.
export const VEHICLE_TYPES = ["tricycle", "car", "pickup", "van", "smallTruck", "truck", "bigTruck", "flatbed", "tow"];
// What the vehicle has.
export const VEHICLE_FEATURES = ["covered", "refrigerated", "tailLift", "crane", "straps"];
// What the transporter moves (also the category of a client's request).
export const TRANSPORT_SERVICES = ["houseMove", "furniture", "appliances", "goods", "materials", "farm", "officeMove", "parcels", "rubbish", "vehicles", "other"];
// What he does besides driving.
export const TRANSPORT_EXTRAS = ["helpers", "disassembly", "packing", "storage"];
// Where he works: inside his city, from his city to other cities, or both.
export const SERVICE_AREAS = ["city", "intercity", "both"];
export const CONTACT_PREFERENCES = ["both", "call", "whatsapp"];
// How his starting price is counted.
export const PRICE_UNITS = ["trip", "hour", "day", "km"];
// How much a client moves (a few items ... a full house).
export const LOAD_SIZES = ["few", "small", "medium", "large", "full"];

export const REQUEST_KINDS = ["city", "intercity"];
export const REQUEST_WHEN = ["now", "scheduled"];
// Request: waiting for offers -> a transporter chosen (accepted) -> ... or closed.
export const REQUEST_STATUSES = ["open", "accepted", "expired", "cancelled"];
// The job, after the client accepted an offer.
export const JOB_STATUSES = ["accepted", "onTheWay", "loading", "onTheRoad", "delivered", "cancelled"];
// What the transporter may move the job to, from each status.
export const JOB_NEXT = {
    accepted: ["onTheWay", "loading"],
    onTheWay: ["loading"],
    loading: ["onTheRoad"],
    onTheRoad: ["delivered"],
};
export const OFFER_STATUSES = ["pending", "accepted", "declined", "withdrawn", "expired"];
export const CANCEL_REASONS = ["changedPlans", "foundOther", "tooExpensive", "dateChanged", "transporterLate", "vehicleProblem", "clientAbsent", "other"];

export const LIMITS = {
    maxImages: 8,
    maxCapacityKg: 60000,
    maxVolumeM3: 120,
    maxIntercityCities: 30,
    maxHelpers: 10,
    maxPrice: 200000,
    maxFloors: 40,
    nowOpenHours: 6, // a "now" request waits for offers this long
    maxDaysAhead: 60, // a move can be booked up to two months ahead
    scheduledCloseMinutes: 60, // offers until one hour before a booked move
    reminderMinutes: 120, // both get a reminder two hours before a booked move
    availableStaleHours: 12, // "available now" switches itself off after this long
    externalAlertMinutes: 5,
    maxRecipients: 200,
    messageMaxLength: 500,
    maxMessagesPerThread: 200,
    chatOpenHours: 48, // after the delivery
};

/* --------------------------------------------------
   Return trips (empty truck on the way back)
   A transporter posts "Casablanca -> Agadir on the 15th, half the truck
   free"; clients book a part of it or contact him.
-------------------------------------------------- */

// open: bookable; full: no space left; done: the date passed; cancelled: by the transporter; hidden: by an admin.
export const TRIP_STATUSES = ["open", "full", "done", "cancelled", "hidden"];
// How the price is counted: for the whole free space, per kg, per item, or to agree with him.
export const TRIP_PRICE_MODES = ["trip", "kg", "item", "agree"];
// Free space when the capacity in kg is not known.
export const TRIP_SPACE = ["quarter", "half", "threeQuarters", "full"];
// Where the things are handed: at his place (depot), door to door, or both.
export const TRIP_PICKUP = ["depot", "door", "both"];
// A booking: waiting for the transporter -> accepted (becomes a job) or refused.
export const BOOKING_STATUSES = ["pending", "accepted", "refused", "cancelled", "expired"];

export const TRIP_LIMITS = {
    maxStops: 5,
    maxFlexibleDays: 3,
    maxDaysAhead: 60,
    maxOpenTrips: 10, // open trips of one transporter at a time
    maxPendingBookings: 5, // pending bookings of one client at a time
    lastCallHours: 48, // the "last call" price shows this long before the date
    doneAfterHours: 24, // a trip turns "done" one day after its date (+ flexible days)
    maxAlerts: 10, // route alerts of one client
    maxAlertRecipients: 300,
    matchRequestsDays: 2, // open requests within ± days of the trip are told
};
