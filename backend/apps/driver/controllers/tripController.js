// backend/apps/driver/controllers/tripController.js
//
// Shared city to city trips: a taxi driver posts a trip with its places and
// price per person; clients going the same way join it until it is full.
//
//   GET    /api/driver/trips?from&to&date        upcoming trips (public)
//   GET    /api/driver/trips/mine                trips I drive
//   GET    /api/driver/trips/joined              trips I joined
//   POST   /api/driver/trips                     post a trip (driver)
//   GET    /api/driver/trips/:id                 a trip (driver: passengers and phones; passenger: driver's phone)
//   PUT    /api/driver/trips/:id                 change meeting point, note, time, places, price (driver)
//   POST   /api/driver/trips/:id/status          { status: cancelled | departed | completed }  (driver)
//   POST   /api/driver/trips/:id/join            { places, note }  (client)
//   POST   /api/driver/trips/:id/leave           (client)
//   DELETE /api/driver/trips/:id/passengers/:passengerId   (driver removes someone)
//   POST   /api/driver/trips/:id/review          { rating, comment, userId? }  after the trip

import DriverProfile from "../models/DriverProfile.js";
import UserReview from "../../main/models/UserReview.js";
import { buildReviewInput, saveDealReview } from "../../main/services/reviews/reviewCore.js";
import { notifyNewReview } from "../../main/services/reviews/reviewNotifier.js";
import { tripTarget } from "../services/reviewAdapter.js";
import SharedTrip from "../models/SharedTrip.js";
import User from "../../main/models/User.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isPublisherSuspended } from "../../main/services/accountStatus.js";
import { LIMITS } from "../utils/driverOptions.js";
import { buildSharedTrip } from "../utils/driverValidation.js";
import { areaCondition } from "../utils/geo.js";
import { isId, ratingsFor, sameUser, toDriverView } from "./driverProfileController.js";
import { notifyTripJoined, notifyTripLeft, notifyTripPassengers } from "../services/rideNotifier.js";
import { refuseIfBlocked } from "../services/taxiBlocks.js";

const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Trip not found." });
const ioOf = (req) => req.app?.get?.("io");

export const takenPlaces = (trip) => (trip.passengers || []).reduce((sum, passenger) => sum + (passenger.places || 1), 0);
export const placesLeft = (trip) => Math.max(0, (trip.places || 0) - takenPlaces(trip));

/** Status as people see it: a trip past its departure shows "departed" until the driver closes it. */
export const tripStatus = (trip, now = new Date()) =>
    ["open", "full"].includes(trip.status) && new Date(trip.departureAt) <= now ? "departed" : trip.status;

const shortName = (user) => (user ? [user.firstName, user.lastName ? `${String(user.lastName).charAt(0)}.` : ""].filter(Boolean).join(" ") : "");
const contactOf = (user) => {
    if (!user) return null;
    const contact = contactFromOwner(user);
    return { phone: contact.phone, whatsappNumber: contact.whatsappNumber, contactVerified: contact.contactVerified };
};

export function toTripView(trip, { now = new Date(), driver = null, viewerId = null, passengers = null, contact = null, rated = null } = {}) {
    const mine = (trip.passengers || []).find((passenger) => sameUser(passenger.userId, viewerId));
    return {
        id: String(trip._id),
        driverId: String(trip.driverId),
        fromCity: trip.fromCity,
        toCity: trip.toCity,
        meetingPoint: trip.meetingPoint || "",
        meetingLocation: trip.meetingLocation?.lat != null ? { lat: trip.meetingLocation.lat, lng: trip.meetingLocation.lng } : null,
        departureAt: trip.departureAt,
        places: trip.places,
        placesLeft: placesLeft(trip),
        passengersCount: (trip.passengers || []).length,
        pricePerPerson: trip.pricePerPerson,
        luggage: Boolean(trip.luggage),
        note: trip.note || "",
        status: tripStatus(trip, now),
        isDriver: sameUser(trip.driverUserId, viewerId),
        myPlaces: mine ? mine.places : 0,
        createdAt: trip.createdAt,
        ...(driver ? { driver } : {}),
        ...(passengers ? { passengers } : {}),
        ...(contact ? { contact } : {}),
        ...(rated ? { rated } : {}),
    };
}

async function driverViews(profileIds, now) {
    const profiles = await DriverProfile.find({ _id: { $in: profileIds } }).lean();
    const users = await User.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select("profileImage").lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    const ratings = await ratingsFor(profiles.map((profile) => profile.userId));
    return new Map(profiles.map((profile) => [String(profile._id), toDriverView(profile, { owner: userOf.get(String(profile.userId)), now, rating: ratings.get(String(profile.userId)) })]));
}

/* --------------------------------------------------
   Lists
-------------------------------------------------- */

/** Upcoming trips filter (pure, tested). */
export function tripListFilter(query = {}, now = new Date()) {
    const filter = { status: { $in: ["open", "full"] }, departureAt: { $gt: now } };
    const from = String(query.from || "").trim().slice(0, 60);
    const to = String(query.to || "").trim().slice(0, 60);
    if (from) filter.fromCity = areaCondition(from);
    if (to) filter.toCity = areaCondition(to);
    // One day (local date "YYYY-MM-DD"; Morocco is UTC+1/UTC+0, the whole day is kept).
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.date || ""))) {
        const start = new Date(`${query.date}T00:00:00Z`);
        const end = new Date(start.getTime() + 86400000);
        filter.departureAt = { $gt: start > now ? start : now, $lt: end };
    }
    if (query.available === "true" || query.available === "1") filter.status = "open";
    return filter;
}

export async function listTrips(req, res) {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const filter = await hideSuspended(tripListFilter(req.query, now), "driverUserId");
        const [trips, total] = await Promise.all([
            SharedTrip.find(filter).sort({ departureAt: 1 }).skip((page - 1) * limit).limit(limit).lean(),
            SharedTrip.countDocuments(filter),
        ]);
        const drivers = await driverViews(trips.map((trip) => trip.driverId), now);
        return res.status(200).json({
            success: true,
            trips: trips.filter((trip) => drivers.has(String(trip.driverId))).map((trip) => toTripView(trip, { now, driver: drivers.get(String(trip.driverId)), viewerId: req.user?.userId })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Driver] Trips error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the trips." });
    }
}

export async function listMyTrips(req, res) {
    try {
        const now = new Date();
        const trips = await SharedTrip.find({ driverUserId: req.user.userId }).sort({ departureAt: -1 }).limit(50).lean();
        return res.status(200).json({ success: true, trips: trips.map((trip) => toTripView(trip, { now, viewerId: req.user.userId })) });
    } catch (error) {
        console.error("[Driver] My trips error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your trips." });
    }
}

export async function listJoinedTrips(req, res) {
    try {
        const now = new Date();
        const trips = await SharedTrip.find({ "passengers.userId": req.user.userId }).sort({ departureAt: -1 }).limit(50).lean();
        const drivers = await driverViews(trips.map((trip) => trip.driverId), now);
        return res.status(200).json({
            success: true,
            trips: trips.map((trip) => toTripView(trip, { now, driver: drivers.get(String(trip.driverId)), viewerId: req.user.userId })),
        });
    } catch (error) {
        console.error("[Driver] Joined trips error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your trips." });
    }
}

/* --------------------------------------------------
   Driver: post, change, close
-------------------------------------------------- */

export async function createTrip(req, res) {
    try {
        const now = new Date();
        const profile = await DriverProfile.findOne({ userId: req.user.userId }).lean();
        if (!profile || profile.status !== "active") return res.status(400).json({ success: false, code: "NO_PROFILE", message: "Publish your driver profile to post a trip." });
        const { data, errors } = buildSharedTrip(req.body || {}, now);
        if (data.places && data.places > (profile.car?.seats || LIMITS.maxSeats)) errors.places = `Your taxi has ${profile.car?.seats} places for passengers.`;
        if (Object.keys(errors).length) return badRequest(res, errors);
        const trip = await SharedTrip.create({ ...data, driverId: profile._id, driverUserId: profile.userId });
        return res.status(201).json({ success: true, trip: toTripView(trip.toObject(), { now, viewerId: req.user.userId }) });
    } catch (error) {
        console.error("[Driver] Trip create error:", error);
        return res.status(500).json({ success: false, message: "Unable to post your trip." });
    }
}

export async function updateTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const trip = await SharedTrip.findById(req.params.id);
        if (!trip || !sameUser(trip.driverUserId, req.user.userId)) return notFound(res);
        if (!["open", "full"].includes(tripStatus(trip, now))) return res.status(400).json({ success: false, message: "This trip can no longer be changed." });

        const { data, errors } = buildSharedTrip({ ...trip.toObject(), ...req.body }, now);
        // Cities stay (passengers joined for that route); places cannot go below the taken ones.
        delete errors.fromCity;
        delete errors.toCity;
        if (data.places && data.places < takenPlaces(trip)) errors.places = `${takenPlaces(trip)} places are already taken.`;
        if (Object.keys(errors).length) return badRequest(res, errors);

        const changedTime = new Date(data.departureAt).getTime() !== new Date(trip.departureAt).getTime();
        trip.set({ meetingPoint: data.meetingPoint, meetingLocation: data.meetingLocation, note: data.note, departureAt: data.departureAt, places: data.places, pricePerPerson: trip.passengers.length ? trip.pricePerPerson : data.pricePerPerson, luggage: data.luggage });
        trip.status = placesLeft(trip) > 0 ? "open" : "full";
        await trip.save();
        if (changedTime && trip.passengers.length) {
            notifyTripPassengers({
                io: ioOf(req),
                trip,
                userIds: trip.passengers.map((passenger) => passenger.userId),
                title: "Trip time changed",
                message: `${trip.fromCity} → ${trip.toCity}: check the new departure time.`,
            });
        }
        return res.status(200).json({ success: true, trip: toTripView(trip.toObject(), { now, viewerId: req.user.userId }) });
    } catch (error) {
        console.error("[Driver] Trip update error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your trip." });
    }
}

const TRIP_MOVES = { cancelled: ["open", "full"], departed: ["open", "full"], completed: ["open", "full", "departed"] };

export async function setTripStatus(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const next = String(req.body?.status || "");
        const trip = await SharedTrip.findById(req.params.id).lean();
        if (!trip || !sameUser(trip.driverUserId, req.user.userId)) return notFound(res);
        if (!(TRIP_MOVES[next] || []).includes(trip.status)) return res.status(400).json({ success: false, message: "This step is not possible now." });
        const updated = await SharedTrip.findOneAndUpdate({ _id: trip._id, status: trip.status }, { $set: { status: next } }, { returnDocument: "after" }).lean();
        if (!updated) return res.status(409).json({ success: false, message: "The trip changed, refresh the page." });

        const userIds = (trip.passengers || []).map((passenger) => passenger.userId);
        if (next === "cancelled" && userIds.length) {
            notifyTripPassengers({ io: ioOf(req), trip, userIds, type: "driver_trip_cancelled", title: "Trip cancelled", message: `The driver cancelled the trip ${trip.fromCity} → ${trip.toCity}.` });
        } else if (next === "completed" && userIds.length) {
            notifyTripPassengers({ io: ioOf(req), trip, userIds, title: "Trip finished", message: "Thank you! Rate your driver." });
        }
        if (next === "completed") await DriverProfile.updateOne({ _id: trip.driverId }, { $inc: { completedRides: 1 } });
        return res.status(200).json({ success: true, status: next });
    } catch (error) {
        console.error("[Driver] Trip status error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the trip." });
    }
}

export async function removePassenger(req, res) {
    try {
        if (!isId(req.params.id) || !isId(req.params.passengerId)) return notFound(res);
        const trip = await SharedTrip.findById(req.params.id);
        if (!trip || !sameUser(trip.driverUserId, req.user.userId)) return notFound(res);
        const passenger = trip.passengers.id(req.params.passengerId);
        if (!passenger) return res.status(404).json({ success: false, message: "Passenger not found." });
        const userId = passenger.userId;
        passenger.deleteOne();
        if (trip.status === "full") trip.status = "open";
        await trip.save();
        notifyTripPassengers({ io: ioOf(req), trip, userIds: [userId], title: "Removed from a trip", message: `The driver removed you from the trip ${trip.fromCity} → ${trip.toCity}.` });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Remove passenger error:", error);
        return res.status(500).json({ success: false, message: "Unable to remove this passenger." });
    }
}

/* --------------------------------------------------
   Client: join, leave
-------------------------------------------------- */

export async function joinTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const places = Math.max(1, Math.min(LIMITS.maxSeats, Number.parseInt(req.body?.places, 10) || 1));
        const note = String(req.body?.note || "").trim().slice(0, 200);
        const trip = await SharedTrip.findById(req.params.id).lean();
        if (!trip || (await isPublisherSuspended(trip.driverUserId))) return notFound(res);
        if (sameUser(trip.driverUserId, req.user.userId)) return res.status(400).json({ success: false, message: "This is your trip." });
        if (await refuseIfBlocked(res, req.user.userId, "client")) return undefined;
        if (tripStatus(trip, now) !== "open") return res.status(409).json({ success: false, code: "CLOSED", message: "This trip is full or closed." });
        if ((trip.passengers || []).some((passenger) => sameUser(passenger.userId, req.user.userId))) return res.status(409).json({ success: false, message: "You already joined this trip." });
        if (places > placesLeft(trip)) return res.status(409).json({ success: false, code: "NOT_ENOUGH", message: `Only ${placesLeft(trip)} place(s) left.` });

        // Taken only if there are still enough places (two clients joining at once).
        const updated = await SharedTrip.findOneAndUpdate(
            {
                _id: trip._id,
                status: "open",
                "passengers.userId": { $ne: req.user.userId },
                $expr: { $lte: [{ $add: [{ $sum: "$passengers.places" }, places] }, "$places"] },
            },
            { $push: { passengers: { userId: req.user.userId, places, note } } },
            { returnDocument: "after" }
        );
        if (!updated) return res.status(409).json({ success: false, code: "RETRY", message: "Places just changed: try again." });
        if (placesLeft(updated) === 0) {
            updated.status = "full";
            await updated.save();
        }
        const user = await User.findById(req.user.userId).select("firstName lastName").lean();
        notifyTripJoined({ io: ioOf(req), trip: updated, places, name: shortName(user) });
        return res.status(200).json({ success: true, trip: toTripView(updated.toObject(), { now, viewerId: req.user.userId }) });
    } catch (error) {
        console.error("[Driver] Join error:", error);
        return res.status(500).json({ success: false, message: "Unable to join this trip." });
    }
}

export async function leaveTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const trip = await SharedTrip.findById(req.params.id);
        if (!trip) return notFound(res);
        const passenger = trip.passengers.find((item) => sameUser(item.userId, req.user.userId));
        if (!passenger) return res.status(404).json({ success: false, message: "You are not in this trip." });
        if (!["open", "full"].includes(tripStatus(trip))) return res.status(400).json({ success: false, message: "This trip already left." });
        passenger.deleteOne();
        if (trip.status === "full") trip.status = "open";
        await trip.save();
        const user = await User.findById(req.user.userId).select("firstName lastName").lean();
        notifyTripLeft({ io: ioOf(req), trip, name: shortName(user) });
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Driver] Leave error:", error);
        return res.status(500).json({ success: false, message: "Unable to leave this trip." });
    }
}

/* --------------------------------------------------
   One trip, review
-------------------------------------------------- */

export async function getTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const now = new Date();
        const trip = await SharedTrip.findById(req.params.id).lean();
        if (!trip) return notFound(res);
        const viewerId = req.user?.userId || null;
        const isDriver = sameUser(trip.driverUserId, viewerId);
        const isPassenger = (trip.passengers || []).some((passenger) => sameUser(passenger.userId, viewerId));
        if (!isDriver && (await isPublisherSuspended(trip.driverUserId))) return notFound(res);

        const drivers = await driverViews([trip.driverId], now);
        const live = ["open", "full", "departed"].includes(tripStatus(trip, now)) && trip.status !== "cancelled";
        let passengers = null;
        let contact = null;
        let rated = null;

        if (isDriver) {
            const users = await User.find({ _id: { $in: (trip.passengers || []).map((passenger) => passenger.userId) } }).select(OWNER_CONTACT_FIELDS).lean();
            const userOf = new Map(users.map((user) => [String(user._id), user]));
            const reviews = await UserReview.find({ service: "driver", kind: "deal", "subject.type": "trip", "subject.id": trip._id, reviewer: viewerId }).select("reviewedUser").lean();
            const reviewed = new Set(reviews.map((review) => String(review.reviewedUser)));
            passengers = (trip.passengers || []).map((passenger) => {
                const user = userOf.get(String(passenger.userId));
                return {
                    id: String(passenger._id),
                    userId: String(passenger.userId),
                    name: shortName(user),
                    profileImage: user?.profileImage || "",
                    places: passenger.places,
                    note: passenger.note || "",
                    joinedAt: passenger.joinedAt,
                    contact: live ? contactOf(user) : null,
                    rated: reviewed.has(String(passenger.userId)),
                };
            });
        } else if (isPassenger) {
            if (live) contact = contactOf(await User.findById(trip.driverUserId).select(OWNER_CONTACT_FIELDS).lean());
            rated = { driver: Boolean(await UserReview.exists({ service: "driver", kind: "deal", "subject.type": "trip", "subject.id": trip._id, reviewer: viewerId })) };
        }

        return res.status(200).json({ success: true, trip: toTripView(trip, { now, driver: drivers.get(String(trip.driverId)), viewerId, passengers, contact, rated }) });
    } catch (error) {
        console.error("[Driver] Trip details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this trip." });
    }
}

export async function reviewTrip(req, res) {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const trip = await SharedTrip.findById(req.params.id).lean();
        if (!trip || trip.status !== "completed") return res.status(400).json({ success: false, message: "You can rate after the trip." });
        const target = tripTarget(trip, req.user.userId, req.body?.userId);
        if (!target) {
            if (sameUser(trip.driverUserId, req.user.userId)) return res.status(400).json({ success: false, message: "Choose a passenger to rate." });
            return notFound(res);
        }
        const { data, errors } = buildReviewInput(req.body || {}, { service: "driver", kind: "deal", role: target.role });
        if (Object.keys(errors).length) return badRequest(res, errors);

        const review = await saveDealReview({ service: "driver", subject: { type: "trip", id: trip._id, title: target.title, link: target.link }, reviewer: req.user.userId, reviewedUser: target.reviewedUser, role: target.role, data });
        notifyNewReview({ io: req.app?.get?.("io"), review, path: "/driver/reviews" });
        return res.status(201).json({ success: true });
    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "You already rated." });
        console.error("[Driver] Trip review error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your rating." });
    }
}
