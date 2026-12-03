// backend/apps/driver/services/taxiStatistics.js
//
// Statistics of the Taxi Driver service, by tab (like Property, Vehicles and
// Daily worker): each tab computes only what it shows.
//   overview   KPIs, requests / rides / unmet over time, how requests end, mix
//              (rides now, booked rides, parcels), drivers online
//   demand     requests by city, cities where clients wait in vain, city to
//              city routes, hours of the day
//   prices     accepted prices (inside the city, city to city), price by city
//   parcels    parcels carried by taxis
//   scheduled  rides booked for later (confirmed by the driver?)
//   community  messages between clients and drivers, favourite drivers,
//              shared trips, reviews, reports
//   drivers    new drivers, drivers by city, the most active drivers
// computeTaxiStatistics(window) merges overview..community (the old single answer).

import DriverFavorite from "../models/DriverFavorite.js";
import DriverProfile from "../models/DriverProfile.js";
import { scopedReviews } from "../../main/services/reviews/reviewCore.js";
import RideMessage from "../models/RideMessage.js";
import RideOffer from "../models/RideOffer.js";
import RideRequest from "../models/RideRequest.js";
import SharedTrip from "../models/SharedTrip.js";
import TaxiBlock from "../models/TaxiBlock.js";
import TaxiReport from "../models/TaxiReport.js";
import { savedStatistics } from "../../main/utils/savedStats.js";
import { bucketExpression, currentMatch, fillHours, hourExpression, rate, round } from "../../main/utils/analytics.js";
import { countPair, mergeTrends } from "../../main/utils/statsKit.js";
import { LIMITS } from "../utils/driverOptions.js";

export const TAXI_STAT_SECTIONS = ["overview", "demand", "prices", "parcels", "scheduled", "community", "drivers"];

const trendOf = (match, valueKey, unit, Model = RideRequest) =>
    Model.aggregate([{ $match: match }, { $group: { _id: bucketExpression("$createdAt", unit), [valueKey]: { $sum: 1 } } }, { $project: { _id: 0, date: "$_id", [valueKey]: 1 } }]);
const inPeriod = (window, base = {}) => currentMatch(window, "createdAt", base);
const onlineSince = (now) => new Date(now.getTime() - LIMITS.onlineStaleHours * 3600000);
const cityKey = (field) => ({ $toLower: { $trim: { input: { $ifNull: [field, ""] } } } });
const fullName = (profile) => (profile ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") : "—");

/* ---------------------------------------------------------------- overview */

export async function taxiOverview(window, now = new Date()) {
    const [requests, completed, accepted, expired, cancelled, noDriver, offers, newDrivers, trips, reports, parcels, scheduled, messages, favorites] = await Promise.all([
        countPair(RideRequest, window, "createdAt"),
        countPair(RideRequest, window, "createdAt", { rideStatus: "completed" }),
        countPair(RideRequest, window, "createdAt", { status: "accepted" }),
        countPair(RideRequest, window, "createdAt", { status: "expired" }),
        countPair(RideRequest, window, "createdAt", { status: "cancelled" }),
        countPair(RideRequest, window, "createdAt", { notifiedDrivers: { $size: 0 }, directDriverId: null }),
        countPair(RideOffer, window, "createdAt"),
        countPair(DriverProfile, window, "createdAt"),
        countPair(SharedTrip, window, "createdAt"),
        countPair(TaxiReport, window, "createdAt"),
        countPair(RideRequest, window, "createdAt", { service: "parcel" }),
        countPair(RideRequest, window, "createdAt", { when: "scheduled" }),
        countPair(RideMessage, window, "createdAt"),
        countPair(DriverFavorite, window, "createdAt"),
    ]);
    const since = onlineSince(now);
    const [trend, seats, stock] = await Promise.all([
        Promise.all([
            trendOf(inPeriod(window), "requests", window.unit),
            trendOf(inPeriod(window, { rideStatus: "completed" }), "completed", window.unit),
            trendOf(inPeriod(window, { status: "expired" }), "unmet", window.unit),
            trendOf(inPeriod(window, { service: "parcel" }), "parcels", window.unit),
            trendOf(inPeriod(window, { when: "scheduled" }), "scheduled", window.unit),
        ]),
        SharedTrip.aggregate([{ $match: inPeriod(window) }, { $unwind: "$passengers" }, { $group: { _id: null, seats: { $sum: "$passengers.places" } } }]),
        Promise.all([
            DriverProfile.countDocuments({ status: "active" }),
            DriverProfile.countDocuments({ status: "active", online: true, lastSeenAt: { $gte: since } }),
            TaxiBlock.countDocuments({}),
            TaxiReport.countDocuments({ status: "open" }),
        ]),
    ]);
    const rideNow = Math.max(0, requests.value - parcels.value - scheduled.value);
    return {
        kpis: { requests, completed, accepted, unmet: expired, cancelled, noDriver, offers, newDrivers, sharedTrips: trips, reports, favorites, parcels, scheduled, messages },
        ratios: {
            acceptRate: rate(accepted.value, requests.value),
            completeRate: rate(completed.value, requests.value),
            unmetRate: rate(expired.value, requests.value),
            noDriverRate: rate(noDriver.value, requests.value),
            offersPerRequest: requests.value ? round(offers.value / requests.value, 1) : 0,
        },
        stock: { drivers: stock[0], onlineNow: stock[1], blocked: stock[2], openReports: stock[3], bookedSeats: seats[0]?.seats || 0 },
        trend: mergeTrends(trend, window, { requests: 0, completed: 0, unmet: 0, parcels: 0, scheduled: 0 }),
        // Requests -> a driver chosen -> completed.
        funnel: [
            { name: "requests", value: requests.value },
            { name: "accepted", value: accepted.value },
            { name: "completed", value: completed.value },
        ],
        // What clients ask for (parcels booked for later count as parcels).
        mix: [
            { name: "rideNow", value: rideNow },
            { name: "scheduled", value: scheduled.value },
            { name: "parcels", value: parcels.value },
        ],
        status: [
            { name: "completed", value: completed.value },
            { name: "acceptedNotFinished", value: Math.max(0, accepted.value - completed.value) },
            { name: "expired", value: expired.value },
            { name: "cancelled", value: cancelled.value },
        ],
    };
}

/* ---------------------------------------------------------------- demand */

export async function taxiDemand(window, now = new Date()) {
    const since = onlineSince(now);
    const [byCityRows, drivers, routes, hours, kinds] = await Promise.all([
        RideRequest.aggregate([
            { $match: inPeriod(window) },
            {
                $group: {
                    _id: cityKey("$pickup.city"),
                    city: { $first: "$pickup.city" },
                    requests: { $sum: 1 },
                    completed: { $sum: { $cond: [{ $eq: ["$rideStatus", "completed"] }, 1, 0] } },
                    accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
                    expired: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
                    noDriver: { $sum: { $cond: [{ $and: [{ $eq: [{ $size: { $ifNull: ["$notifiedDrivers", []] } }, 0] }, { $eq: ["$directDriverId", null] }] }, 1, 0] } },
                    priceSum: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, { $ifNull: ["$price", 0] }, 0] } },
                },
            },
            { $sort: { requests: -1 } },
            { $limit: 30 },
        ]),
        DriverProfile.aggregate([
            { $match: { status: "active" } },
            {
                $group: {
                    _id: cityKey("$baseCity"),
                    drivers: { $sum: 1 },
                    online: { $sum: { $cond: [{ $and: [{ $eq: ["$online", true] }, { $gte: ["$lastSeenAt", since] }] }, 1, 0] } },
                },
            },
        ]),
        RideRequest.aggregate([
            { $match: inPeriod(window, { kind: "intercity" }) },
            { $group: { _id: { from: "$pickup.city", to: "$destination.city" }, count: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
        ]),
        RideRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: hourExpression("$createdAt"), count: { $sum: 1 } } }, { $project: { _id: 0, hour: "$_id", count: 1 } }]),
        RideRequest.aggregate([{ $match: inPeriod(window) }, { $group: { _id: "$kind", value: { $sum: 1 } } }]),
    ]);
    const driversByCity = new Map(drivers.map((row) => [row._id, row]));
    const byCity = byCityRows
        .filter((row) => row._id)
        .map((row) => {
            const supply = driversByCity.get(row._id) || { drivers: 0, online: 0 };
            return {
                city: row.city,
                requests: row.requests,
                completed: row.completed,
                accepted: row.accepted,
                unmet: row.expired,
                noDriver: row.noDriver,
                unmetRate: rate(row.expired, row.requests),
                averagePrice: row.accepted ? round(row.priceSum / row.accepted, 0) : null,
                drivers: supply.drivers,
                onlineNow: supply.online,
            };
        });
    return {
        byCity,
        // Cities where clients wait in vain: most unanswered requests first.
        unmetCities: [...byCity].filter((row) => row.unmet + row.noDriver > 0).sort((a, b) => b.unmet + b.noDriver - (a.unmet + a.noDriver)).slice(0, 10),
        routes: routes.map((row) => ({ from: row._id.from, to: row._id.to, count: row.count, accepted: row.accepted })),
        hours: fillHours(hours),
        kinds: kinds.filter((row) => row._id).map((row) => ({ name: row._id, value: row.value })),
    };
}

/* ---------------------------------------------------------------- prices */

export async function taxiPrices(window) {
    const [prices, cityPrices, offerSpread] = await Promise.all([
        RideRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", price: { $gt: 0 } }) },
            {
                $group: {
                    _id: "$kind",
                    rides: { $sum: 1 },
                    average: { $avg: "$price" },
                    min: { $min: "$price" },
                    max: { $max: "$price" },
                    perKm: { $avg: { $cond: [{ $gt: ["$distanceKm", 0.5] }, { $divide: ["$price", "$distanceKm"] }, null] } },
                },
            },
        ]),
        // Average accepted price by pickup city, inside the city and city to city.
        RideRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", price: { $gt: 0 } }) },
            { $group: { _id: { city: cityKey("$pickup.city"), kind: "$kind" }, city: { $first: "$pickup.city" }, average: { $avg: "$price" }, rides: { $sum: 1 } } },
            { $sort: { rides: -1 } },
            { $limit: 40 },
        ]),
        // Prices sent by drivers vs the accepted one: how much the clients save by comparing.
        RideOffer.aggregate([
            { $match: inPeriod(window) },
            { $group: { _id: "$requestId", min: { $min: "$price" }, max: { $max: "$price" }, offers: { $sum: 1 } } },
            { $match: { offers: { $gt: 1 } } },
            { $group: { _id: null, requests: { $sum: 1 }, spread: { $avg: { $subtract: ["$max", "$min"] } }, offers: { $avg: "$offers" } } },
        ]),
    ]);
    const priceOf = (kind) => {
        const row = prices.find((item) => item._id === kind);
        return row ? { rides: row.rides, average: round(row.average, 0), min: row.min, max: row.max, perKm: row.perKm == null ? null : round(row.perKm, 1) } : { rides: 0, average: null, min: null, max: null, perKm: null };
    };
    const byCity = new Map();
    for (const row of cityPrices) {
        if (!row._id?.city) continue;
        const item = byCity.get(row._id.city) || { city: row.city, city_rides: 0, cityPrice: null, intercityPrice: null, intercity_rides: 0 };
        if (row._id.kind === "intercity") Object.assign(item, { intercityPrice: round(row.average, 0), intercity_rides: row.rides });
        else Object.assign(item, { cityPrice: round(row.average, 0), city_rides: row.rides });
        byCity.set(row._id.city, item);
    }
    const spread = offerSpread[0];
    return {
        prices: { city: priceOf("city"), intercity: priceOf("intercity"), parcel: await parcelPrice(window) },
        priceByCity: [...byCity.values()].map((row) => ({ city: row.city, cityPrice: row.cityPrice, intercityPrice: row.intercityPrice, rides: row.city_rides + row.intercity_rides })).slice(0, 12),
        competition: { requests: spread?.requests || 0, averageSpread: spread ? round(spread.spread, 0) : null, offersPerRequest: spread ? round(spread.offers, 1) : null },
    };
}

async function parcelPrice(window) {
    const [row] = await RideRequest.aggregate([
        { $match: inPeriod(window, { service: "parcel", status: "accepted", price: { $gt: 0 } }) },
        { $group: { _id: null, rides: { $sum: 1 }, average: { $avg: "$price" }, min: { $min: "$price" }, max: { $max: "$price" } } },
    ]);
    return row ? { rides: row.rides, average: round(row.average, 0), min: row.min, max: row.max, perKm: null } : { rides: 0, average: null, min: null, max: null, perKm: null };
}

/* ---------------------------------------------------------------- parcels + booked rides */

async function serviceFacets(window) {
    const rows = await RideRequest.aggregate([
        { $match: inPeriod(window, { $or: [{ service: "parcel" }, { when: "scheduled" }] }) },
        {
            $facet: {
                parcels: [
                    { $match: { service: "parcel" } },
                    {
                        $group: {
                            _id: null,
                            requests: { $sum: 1 },
                            accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
                            delivered: { $sum: { $cond: [{ $eq: ["$rideStatus", "completed"] }, 1, 0] } },
                            unmet: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
                            intercity: { $sum: { $cond: [{ $eq: ["$kind", "intercity"] }, 1, 0] } },
                            fragile: { $sum: { $cond: [{ $eq: ["$parcel.fragile", true] }, 1, 0] } },
                            priceSum: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, { $ifNull: ["$price", 0] }, 0] } },
                        },
                    },
                ],
                parcelSizes: [{ $match: { service: "parcel" } }, { $group: { _id: { $ifNull: ["$parcel.size", "small"] }, value: { $sum: 1 } } }, { $sort: { value: -1 } }],
                parcelRoutes: [
                    { $match: { service: "parcel" } },
                    { $group: { _id: { from: "$pickup.city", to: "$destination.city" }, count: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } } } },
                    { $sort: { count: -1 } },
                    { $limit: 10 },
                ],
                scheduled: [
                    { $match: { when: "scheduled" } },
                    {
                        $group: {
                            _id: null,
                            requests: { $sum: 1 },
                            accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } },
                            completed: { $sum: { $cond: [{ $eq: ["$rideStatus", "completed"] }, 1, 0] } },
                            unmet: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
                            confirmed: { $sum: { $cond: [{ $ne: [{ $ifNull: ["$driverConfirmedAt", null] }, null] }, 1, 0] } },
                            driverCancelled: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "cancelled"] }, { $eq: ["$cancelledBy", "driver"] }] }, 1, 0] } },
                            // How long ahead clients book (hours).
                            leadHours: { $avg: { $divide: [{ $subtract: ["$scheduledAt", "$createdAt"] }, 3600000] } },
                        },
                    },
                ],
                // Booked for which hour of the day (airport at 6:00...).
                scheduledHours: [{ $match: { when: "scheduled", scheduledAt: { $ne: null } } }, { $group: { _id: hourExpression("$scheduledAt"), count: { $sum: 1 } } }, { $project: { _id: 0, hour: "$_id", count: 1 } }],
                // Booked rides by destination (airport, station...).
                scheduledPlaces: [
                    { $match: { when: "scheduled" } },
                    { $group: { _id: { city: "$destination.city", address: { $toLower: { $trim: { input: { $ifNull: ["$destination.address", ""] } } } } }, address: { $first: "$destination.address" }, count: { $sum: 1 } } },
                    { $sort: { count: -1 } },
                    { $limit: 8 },
                ],
            },
        },
    ]);
    return rows?.[0] || {};
}

export async function taxiParcels(window, facets = null) {
    const [data, parcels, parcelTrend] = await Promise.all([facets || serviceFacets(window), countPair(RideRequest, window, "createdAt", { service: "parcel" }), trendOf(inPeriod(window, { service: "parcel" }), "parcels", window.unit)]);
    const row = data.parcels?.[0] || { requests: 0, accepted: 0, delivered: 0, unmet: 0, intercity: 0, fragile: 0, priceSum: 0 };
    return {
        kpis: { parcels },
        parcels: {
            requests: row.requests,
            accepted: row.accepted,
            delivered: row.delivered,
            unmet: row.unmet,
            intercity: row.intercity,
            fragile: row.fragile,
            acceptRate: rate(row.accepted, row.requests),
            deliveredRate: rate(row.delivered, row.accepted),
            averagePrice: row.accepted ? round(row.priceSum / row.accepted, 0) : null,
            sizes: (data.parcelSizes || []).map((item) => ({ name: item._id, value: item.value })),
            routes: (data.parcelRoutes || []).map((item) => ({ from: item._id?.from, to: item._id?.to, count: item.count, accepted: item.accepted })),
            trend: mergeTrends([parcelTrend], window, { parcels: 0 }),
        },
    };
}

export async function taxiScheduled(window, facets = null) {
    const [data, scheduled, scheduledTrend] = await Promise.all([facets || serviceFacets(window), countPair(RideRequest, window, "createdAt", { when: "scheduled" }), trendOf(inPeriod(window, { when: "scheduled" }), "scheduled", window.unit)]);
    const row = data.scheduled?.[0] || { requests: 0, accepted: 0, completed: 0, unmet: 0, confirmed: 0, driverCancelled: 0, leadHours: null };
    return {
        kpis: { scheduled },
        scheduled: {
            requests: row.requests,
            accepted: row.accepted,
            completed: row.completed,
            unmet: row.unmet,
            confirmed: row.confirmed,
            driverCancelled: row.driverCancelled,
            acceptRate: rate(row.accepted, row.requests),
            confirmRate: rate(row.confirmed, row.accepted),
            leadHours: row.leadHours == null ? null : round(row.leadHours, 1),
            hours: fillHours(data.scheduledHours || []),
            places: (data.scheduledPlaces || []).filter((item) => item._id?.city).map((item) => ({ city: item._id.city, address: item.address || "", count: item.count })),
            trend: mergeTrends([scheduledTrend], window, { scheduled: 0 }),
        },
    };
}

/* ---------------------------------------------------------------- community */

export async function taxiCommunity(window) {
    const [messages, favoritesKpi, reviews, chatRows, favorites, ratingRows, messageTrend] = await Promise.all([
        countPair(RideMessage, window, "createdAt"),
        countPair(DriverFavorite, window, "createdAt"),
        countPair(scopedReviews("driver", {}), window, "createdAt"),
        // Requests where the client and a driver talked, and how many became a ride.
        RideMessage.aggregate([
            { $match: inPeriod(window) },
            { $group: { _id: { request: "$requestId", driver: "$driverId" }, messages: { $sum: 1 } } },
            { $group: { _id: "$_id.request", threads: { $sum: 1 }, messages: { $sum: "$messages" } } },
            { $lookup: { from: RideRequest.collection.name, localField: "_id", foreignField: "_id", as: "request" } },
            { $project: { threads: 1, messages: 1, accepted: { $cond: [{ $eq: [{ $arrayElemAt: ["$request.status", 0] }, "accepted"] }, 1, 0] } } },
            { $group: { _id: null, requests: { $sum: 1 }, threads: { $sum: "$threads" }, messages: { $sum: "$messages" }, accepted: { $sum: "$accepted" } } },
        ]),
        savedStatistics({ Model: DriverFavorite, itemField: "driverId", window }),
        // Ratings given in the period: drivers rated by clients, clients by drivers.
        scopedReviews("driver", {}).aggregate([{ $match: inPeriod(window) }, { $group: { _id: { $cond: [{ $eq: ["$role", "provider"] }, "driver", "client"] }, average: { $avg: "$rating" }, count: { $sum: 1 } } }]),
        trendOf(inPeriod(window), "messages", window.unit, RideMessage),
    ]);
    const chatRow = chatRows?.[0] || { requests: 0, threads: 0, messages: 0, accepted: 0 };
    const profiles = await DriverProfile.find({ _id: { $in: favorites.topRows.map((row) => row._id) } }).select("firstName lastName baseCity taxiNumber status").lean();
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    const ratingOf = (role) => {
        const row = (ratingRows || []).find((item) => item._id === role);
        return row ? { average: round(row.average, 1), count: row.count } : { average: null, count: 0 };
    };
    return {
        kpis: { messages, favorites: favoritesKpi, reviews },
        chat: {
            messages: chatRow.messages,
            conversations: chatRow.threads,
            requests: chatRow.requests,
            acceptedAfterChat: chatRow.accepted,
            chatAcceptRate: rate(chatRow.accepted, chatRow.requests),
            messagesPerConversation: chatRow.threads ? round(chatRow.messages / chatRow.threads, 1) : 0,
            trend: mergeTrends([messageTrend], window, { messages: 0 }),
        },
        ratings: { drivers: ratingOf("driver"), clients: ratingOf("client") },
        favorites: {
            savers: favorites.savers,
            driversKept: favorites.itemsSaved,
            totalNow: favorites.totalNow,
            trend: mergeTrends([favorites.trend], window, { saves: 0 }),
            mostFavorited: favorites.topRows.map((row) => {
                const profile = profileOf.get(String(row._id));
                return {
                    id: String(row._id),
                    name: fullName(profile),
                    city: profile?.baseCity || "",
                    taxiNumber: profile?.taxiNumber || "",
                    active: profile?.status === "active",
                    saves: row.saves,
                    link: `/driver/${row._id}`,
                };
            }),
        },
    };
}

/* ---------------------------------------------------------------- drivers */

export async function taxiDrivers(window, now = new Date()) {
    const since = onlineSince(now);
    const [newDrivers, offers, profileRows, areas, topRows, newTrend, offerRows] = await Promise.all([
        countPair(DriverProfile, window, "createdAt"),
        countPair(RideOffer, window, "createdAt"),
        DriverProfile.aggregate([
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
                    online: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $eq: ["$online", true] }, { $gte: ["$lastSeenAt", since] }] }, 1, 0] } },
                    parcels: { $sum: { $cond: [{ $and: [{ $eq: ["$status", "active"] }, { $ne: ["$acceptsParcels", false] }] }, 1, 0] } },
                    withPhotos: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ["$carImages", []] } }, 0] }, 1, 0] } },
                    whatsappAlerts: { $sum: { $cond: [{ $eq: ["$alerts.whatsapp", true] }, 1, 0] } },
                },
            },
        ]),
        DriverProfile.aggregate([{ $match: { status: "active" } }, { $group: { _id: { $ifNull: ["$serviceArea", "city"] }, value: { $sum: 1 } } }]),
        // The most active drivers in the period: rides taken (accepted), then completed.
        RideRequest.aggregate([
            { $match: inPeriod(window, { status: "accepted", driverId: { $ne: null } }) },
            {
                $group: {
                    _id: "$driverId",
                    rides: { $sum: 1 },
                    completed: { $sum: { $cond: [{ $eq: ["$rideStatus", "completed"] }, 1, 0] } },
                    parcels: { $sum: { $cond: [{ $eq: ["$service", "parcel"] }, 1, 0] } },
                    earnings: { $sum: { $cond: [{ $eq: ["$rideStatus", "completed"] }, { $ifNull: ["$price", 0] }, 0] } },
                },
            },
            { $sort: { rides: -1, completed: -1 } },
            { $limit: 10 },
        ]),
        trendOf(inPeriod(window), "newDrivers", window.unit, DriverProfile),
        // Prices sent and accepted, per driver (answer rate of the drivers).
        RideOffer.aggregate([
            { $match: inPeriod(window) },
            { $group: { _id: null, offers: { $sum: 1 }, accepted: { $sum: { $cond: [{ $eq: ["$status", "accepted"] }, 1, 0] } }, drivers: { $addToSet: "$driverId" } } },
            { $project: { offers: 1, accepted: 1, drivers: { $size: "$drivers" } } },
        ]),
    ]);
    const profiles = await DriverProfile.find({ _id: { $in: topRows.map((row) => row._id) } }).select("firstName lastName baseCity taxiNumber status").lean();
    const profileOf = new Map(profiles.map((profile) => [String(profile._id), profile]));
    const stock = profileRows?.[0] || { total: 0, active: 0, online: 0, parcels: 0, withPhotos: 0, whatsappAlerts: 0 };
    const offerRow = offerRows?.[0] || { offers: 0, accepted: 0, drivers: 0 };
    return {
        kpis: { newDrivers, offers },
        drivers: {
            total: stock.total,
            active: stock.active,
            onlineNow: stock.online,
            acceptParcels: stock.parcels,
            withPhotos: stock.withPhotos,
            whatsappAlerts: stock.whatsappAlerts,
            answering: offerRow.drivers,
            offerAcceptRate: rate(offerRow.accepted, offerRow.offers),
            serviceAreas: (areas || []).map((row) => ({ name: row._id, value: row.value })),
            trend: mergeTrends([newTrend], window, { newDrivers: 0 }),
            top: topRows.map((row) => {
                const profile = profileOf.get(String(row._id));
                return {
                    id: String(row._id),
                    name: fullName(profile),
                    city: profile?.baseCity || "",
                    taxiNumber: profile?.taxiNumber || "",
                    active: profile?.status === "active",
                    rides: row.rides,
                    completed: row.completed,
                    parcels: row.parcels,
                    earnings: row.earnings,
                    link: `/driver/${row._id}`,
                };
            }),
        },
    };
}

/* ---------------------------------------------------------------- all */

const SECTION_FUNCTIONS = {
    overview: taxiOverview,
    demand: taxiDemand,
    prices: taxiPrices,
    parcels: taxiParcels,
    scheduled: taxiScheduled,
    community: taxiCommunity,
    drivers: taxiDrivers,
};

/** One tab of the statistics. */
export const computeTaxiSection = (section, window, now = new Date()) => (SECTION_FUNCTIONS[section] ? SECTION_FUNCTIONS[section](window, now) : null);

/** Everything but the drivers tab, in one answer (as before the tabs). */
export async function computeTaxiStatistics(window, now = new Date()) {
    const facets = await serviceFacets(window);
    const [overview, demand, prices, parcels, scheduled, community] = await Promise.all([
        taxiOverview(window, now),
        taxiDemand(window, now),
        taxiPrices(window),
        taxiParcels(window, facets),
        taxiScheduled(window, facets),
        taxiCommunity(window),
    ]);
    return {
        ...overview,
        ...demand,
        ...prices,
        prices: { city: prices.prices.city, intercity: prices.prices.intercity, parcel: prices.prices.parcel },
        parcels: parcels.parcels,
        scheduled: scheduled.scheduled,
        chat: community.chat,
        ratings: community.ratings,
        favorites: community.favorites,
        kpis: { ...overview.kpis, reviews: community.kpis.reviews },
    };
}
