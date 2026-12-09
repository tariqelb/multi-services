// backend/apps/courier/utils/deliveryOptions.js
// Choices and limits of the Delivery man service: errands and small
// deliveries inside a city (or to a nearby town), on foot, by bike, scooter,
// motorbike, car or small van.

// Vehicles, from the smallest. Usual max kg in the frontend.
export const VEHICLE_TYPES = ["onFoot", "bicycle", "scooter", "motorbike", "car", "van"];
// What he has / accepts.
export const VEHICLE_FEATURES = ["thermalBag", "bigBox", "fragileOk", "cold"];
// What he delivers (also the category of a client's request).
export const DELIVERY_SERVICES = ["parcels", "food", "groceries", "shopping", "documents", "pharmacy", "flowers", "keys", "other"];
// What he does besides carrying.
export const DELIVERY_EXTRAS = ["cashOnDelivery", "buyForMe", "waitAndReturn", "night"];
// Where he works: inside his city, to nearby towns, or both.
export const SERVICE_AREAS = ["city", "nearby", "both"];
export const CONTACT_PREFERENCES = ["both", "call", "whatsapp"];
// How big the thing is.
export const LOAD_SIZES = ["envelope", "small", "medium", "large"];
export const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6]; // 0 = Sunday

// city: inside one city / metro area; intercity: to a nearby town.
export const REQUEST_KINDS = ["city", "intercity"];
export const REQUEST_WHEN = ["now", "scheduled"];
export const REQUEST_STATUSES = ["open", "accepted", "expired", "cancelled"];
// The delivery, after the client accepted a price.
export const JOB_STATUSES = ["accepted", "toPickup", "pickedUp", "onTheWay", "delivered", "cancelled"];
// What the delivery man may move the job to, from each status.
export const JOB_NEXT = {
    accepted: ["toPickup", "pickedUp"],
    toPickup: ["pickedUp"],
    pickedUp: ["onTheWay", "delivered"],
    onTheWay: ["delivered"],
};
export const OFFER_STATUSES = ["pending", "accepted", "declined", "withdrawn", "expired"];
export const CANCEL_REASONS = ["changedPlans", "foundOther", "tooExpensive", "dateChanged", "courierLate", "vehicleProblem", "clientAbsent", "shopClosed", "other"];

export const LIMITS = {
    maxImages: 4,
    maxCapacityKg: 1500,
    maxVolumeL: 5000,
    maxNearbyCities: 15,
    maxNeighbourhoods: 20,
    maxPrice: 20000,
    maxAdvance: 5000, // money he can advance for "buy for me"
    maxCash: 50000, // cash to collect on delivery
    nowOpenHours: 2, // a "now" request waits for prices this long
    maxDaysAhead: 30,
    scheduledCloseMinutes: 30, // prices until 30 min before a booked delivery
    reminderMinutes: 60, // reminder one hour before
    availableStaleHours: 8, // "available now" switches itself off after this long
    locationFreshMinutes: 30, // a position older than this is not shown on the map
    externalAlertMinutes: 3,
    maxRecipients: 200,
    messageMaxLength: 500,
    maxMessagesPerThread: 200,
    chatOpenHours: 24, // after the delivery
    codeLength: 4,
    maxAddresses: 10, // saved addresses per client
};

// Saved addresses of a client (home, work...).
export const ADDRESS_LABELS = ["home", "work", "shop", "other"];
