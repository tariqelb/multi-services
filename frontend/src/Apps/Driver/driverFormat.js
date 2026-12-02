// src/Apps/Driver/driverFormat.js
// Labels, choices and small helpers of the Driver (taxi) service.

import { useEffect, useState } from "react";

import moroccanCities from "../../data/moroccanCities";

export const SERVICE_AREAS = ["city", "intercity", "both"];
export const LANGUAGES = ["ar", "fr", "en", "es", "amazigh"];
export const CAR_COLORS = ["white", "beige", "red", "blue", "black", "grey", "silver", "green", "yellow", "other"];
export const CANCEL_REASONS_CLIENT = ["changedMind", "foundOther", "tooLong", "driverLate", "priceIssue", "other"];
export const CANCEL_REASONS_DRIVER = ["clientAbsent", "carProblem", "tooLong", "other"];
export const RIDE_STEPS = ["accepted", "onTheWay", "arrived", "started", "completed"];
export const NEXT_STEP = { accepted: "onTheWay", onTheWay: "arrived", arrived: "started", started: "completed" };

export const COLOR_SWATCH = {
    white: "#F8FAFC",
    beige: "#E7D7B8",
    red: "#DC2626",
    blue: "#2563EB",
    black: "#111827",
    grey: "#6B7280",
    silver: "#CBD5E1",
    green: "#16A34A",
    yellow: "#FACC15",
    other: "#A3A3A3",
};

export const langOf = (i18n) => {
    const code = String(i18n?.resolvedLanguage || i18n?.language || "en").slice(0, 2);
    return ["fr", "ar"].includes(code) ? code : "en";
};

export function cityName(city, lang) {
    const found = moroccanCities.find((item) => item.en.toLowerCase() === String(city || "").toLowerCase());
    return found && lang === "ar" ? found.ar || found.en : city || "";
}

export const placeText = (place, lang) => [place?.address, cityName(place?.city, lang)].filter(Boolean).join(", ");

export const formatNumber = (value, lang) => {
    try {
        return new Intl.NumberFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-MA" : "en-US").format(value);
    } catch {
        return String(value);
    }
};

export const money = (t, value, lang) => `${formatNumber(value, lang)} ${t("driverApp.currency", "MAD")}`;

export function formatDateTime(value, lang) {
    if (!value) return "";
    try {
        return new Intl.DateTimeFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        }).format(new Date(value));
    } catch {
        return String(value);
    }
}

export const fullName = (driver) => [driver?.firstName, driver?.lastName].filter(Boolean).join(" ");

export const areaLabel = (t, area) =>
    ({
        city: t("driverApp.area.city", "Inside the city"),
        intercity: t("driverApp.area.intercity", "City to city"),
        both: t("driverApp.area.both", "Inside the city and city to city"),
    })[area] || area;

export const languageLabel = (t, value) => t(`driverApp.languages.${value}`, value);
export const colorLabel = (t, value) => t(`driverApp.colors.${value}`, value);
const PARCEL_STEPS = { accepted: "Driver chosen", onTheWay: "Coming for the parcel", arrived: "At the pickup place", started: "Parcel picked up", completed: "Delivered", cancelled: "Cancelled" };
/** Step of a ride; a parcel has its own words ("Parcel picked up", "Delivered"). */
export const stepLabel = (t, value, service = "ride") =>
    service === "parcel" && PARCEL_STEPS[value] ? t(`driverApp.parcelSteps.${value}`, PARCEL_STEPS[value]) : t(`driverApp.steps.${value}`, value);
export const isParcel = (request) => request?.service === "parcel";
export const emptyParcel = () => ({ size: "small", description: "", fragile: false, pickupNote: "", recipientName: "", recipientPhone: "" });
export const parcelSizeLabel = (t, size) =>
    t(`driverApp.parcel.sizeShort.${size || "small"}`, { small: "Small parcel", medium: "Medium parcel", large: "Large parcel" }[size] || "Parcel");
export const reasonLabel = (t, value) => t(`driverApp.reasons.${value}`, value);

export const carText = (t, car = {}) =>
    [[car.make, car.model].filter(Boolean).join(" "), car.color ? colorLabel(t, car.color) : "", car.year ? String(car.year) : ""].filter(Boolean).join(" · ");

/** Request status as the client sees it. */
export function requestStatusLabel(t, request) {
    if (request.status === "accepted") return stepLabel(t, request.rideStatus || "accepted", request.service);
    return t(`driverApp.requestStatus.${request.status}`, request.status);
}

export const STATUS_TONES = { open: "info", accepted: "success", onTheWay: "info", arrived: "warning", started: "info", completed: "success", cancelled: "error", expired: "default" };
export const toneOf = (request) => STATUS_TONES[request.status === "accepted" ? request.rideStatus : request.status] || "default";

/** Seconds left before a date (updates every second). */
export function useCountdown(until) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!until) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [until]);
    return until ? Math.max(0, Math.round((new Date(until).getTime() - now) / 1000)) : 0;
}

export const mmss = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Browser position (resolves null when refused or unavailable). */
export function currentPosition({ timeout = 10000 } = {}) {
    return new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout, maximumAge: 60000 }
        );
    });
}
