// backend/apps/driver/services/driverExternalAlerts.js
//
// New ride (or parcel) request: besides the app notification (bell, live update, sound),
// drivers who asked for it also receive a WhatsApp message and / or an SMS,
// so they do not miss a client when the app is closed.
//   WhatsApp: the approved alert template (see main/services/whatsappService.js),
//             to the driver's verified WhatsApp number.
//   SMS:      EnvoiSMS, to the verified phone number. It costs money, so it is
//             off unless DRIVER_SMS_ALERTS=true in .env.
// At most one WhatsApp / SMS per driver every few minutes (LIMITS.externalAlertMinutes).

import DriverProfile from "../models/DriverProfile.js";
import User from "../../main/models/User.js";
import { isWhatsAppConfigured, sendWhatsAppAlert } from "../../main/services/whatsappService.js";
import { isSmsConfigured, sendTextSms, smsAlertsOn } from "../../main/services/smsService.js";
import { getUserWhatsApp } from "../../main/utils/whatsapp.js";
import { LIMITS } from "../utils/driverOptions.js";

export const smsAlertsEnabled = () => smsAlertsOn() && process.env.DRIVER_SMS_ALERTS === "true" && isSmsConfigured();
export const whatsappAlertsEnabled = () => isWhatsAppConfigured();

const TEXTS = {
    en: {
        heading: (request) => (request.service === "parcel" ? "New parcel to carry" : request.kind === "intercity" ? "New city to city taxi request" : "New taxi request"),
        parcel: "parcel",
        when: (request) => (request.when === "scheduled" ? `booked for ${new Date(request.scheduledAt).toLocaleString("en-GB", { timeZone: "Africa/Casablanca" })}` : "now"),
        sms: (route, when, url) => `MultiServices Taxi: new request ${route} (${when}). Send your price: ${url}`,
    },
    fr: {
        heading: (request) => (request.service === "parcel" ? "Nouveau colis à transporter" : request.kind === "intercity" ? "Nouvelle demande de taxi entre villes" : "Nouvelle demande de taxi"),
        parcel: "colis",
        when: (request) => (request.when === "scheduled" ? `réservé pour le ${new Date(request.scheduledAt).toLocaleString("fr-FR", { timeZone: "Africa/Casablanca" })}` : "maintenant"),
        sms: (route, when, url) => `MultiServices Taxi : nouvelle demande ${route} (${when}). Envoyez votre prix : ${url}`,
    },
    ar: {
        heading: (request) => (request.service === "parcel" ? "طرد جديد للنقل" : request.kind === "intercity" ? "طلب طاكسي جديد بين المدن" : "طلب طاكسي جديد"),
        parcel: "طرد",
        when: (request) => (request.when === "scheduled" ? `حجز ليوم ${new Date(request.scheduledAt).toLocaleString("ar-MA", { timeZone: "Africa/Casablanca" })}` : "الآن"),
        sms: (route, when, url) => `MultiServices طاكسي: طلب جديد ${route} (${when}). أرسل سعرك: ${url}`,
    },
};

const langOf = (value) => (["fr", "ar"].includes(value) ? value : "en");
const place = (value) => [value?.address, value?.city].filter(Boolean).join(", ");

/** Drivers (profiles with userId and alerts) who may get a WhatsApp / SMS now. Pure, tested. */
export function dueForExternalAlert(profiles = [], now = new Date(), { whatsapp = whatsappAlertsEnabled(), sms = smsAlertsEnabled() } = {}) {
    const since = now.getTime() - LIMITS.externalAlertMinutes * 60000;
    return profiles.filter(
        (profile) =>
            ((whatsapp && profile.alerts?.whatsapp) || (sms && profile.alerts?.sms)) &&
            (!profile.lastExternalAlertAt || new Date(profile.lastExternalAlertAt).getTime() < since)
    );
}

export async function sendExternalDriverAlerts(request, drivers = [], deps = {}) {
    const {
        now = new Date(),
        ProfileModel = DriverProfile,
        UserModel = User,
        sendWhatsApp = sendWhatsAppAlert,
        sendSms = sendTextSms,
        whatsapp = whatsappAlertsEnabled(),
        sms = smsAlertsEnabled(),
    } = deps;
    const summary = { whatsapp: 0, sms: 0 };
    if (!drivers.length || (!whatsapp && !sms)) return summary;

    const profiles = await ProfileModel.find({ _id: { $in: drivers.map((driver) => driver._id) } }).select("userId alerts lastExternalAlertAt").lean();
    const due = dueForExternalAlert(profiles, now, { whatsapp, sms });
    if (!due.length) return summary;

    const users = await UserModel.find({ _id: { $in: due.map((profile) => profile.userId) } })
        .select("language phoneNumber phoneVerified whatsappNumber whatsappVerified accountStatus")
        .lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    const frontend = (process.env.FRONTEND_URL || "https://multi-services-frontend.vercel.app").replace(/\/$/, "");
    const url = `${frontend}/driver/rides/${request._id}`;
    const route = `${place(request.pickup)} → ${place(request.destination)}`;

    await Promise.allSettled(
        due.map(async (profile) => {
            const user = userOf.get(String(profile.userId));
            if (!user || (user.accountStatus && user.accountStatus !== "active")) return;
            const text = TEXTS[langOf(user.language)];
            let sent = false;

            const wa = getUserWhatsApp(user);
            if (whatsapp && profile.alerts?.whatsapp && wa.verified) {
                try {
                    const result = await sendWhatsApp({
                        to: wa.number,
                        language: user.language,
                        heading: text.heading(request),
                        title: route,
                        details: `${text.when(request)} · ${request.service === "parcel" ? `📦 ${text.parcel}` : `${request.passengers}👤`}`,
                        url,
                    });
                    if (result?.sent) {
                        summary.whatsapp += 1;
                        sent = true;
                    }
                } catch (error) {
                    console.error("[Driver] WhatsApp alert failed:", error.message);
                }
            }
            if (sms && profile.alerts?.sms && user.phoneVerified && user.phoneNumber && !sent) {
                try {
                    await sendSms({ to: user.phoneNumber, message: text.sms(route, text.when(request), url), key: `ride:${request._id}:${profile._id}` });
                    summary.sms += 1;
                    sent = true;
                } catch (error) {
                    console.error("[Driver] SMS alert failed:", error.message);
                }
            }
            if (sent) await ProfileModel.updateOne({ _id: profile._id }, { $set: { lastExternalAlertAt: now } });
        })
    );
    return summary;
}
