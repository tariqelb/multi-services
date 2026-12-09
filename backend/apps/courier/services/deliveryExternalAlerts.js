// backend/apps/courier/services/deliveryExternalAlerts.js
//
// New delivery request: besides the app notification (bell, live update,
// sound), couriers who asked for it get a WhatsApp message on their
// verified number, so they do not miss a client when the app is closed.
// At most one per courier every few minutes (LIMITS.externalAlertMinutes).

import CourierProfile from "../models/CourierProfile.js";
import User from "../../main/models/User.js";
import { isWhatsAppConfigured, sendWhatsAppAlert } from "../../main/services/whatsappService.js";
import { getUserWhatsApp } from "../../main/utils/whatsapp.js";
import { LIMITS } from "../utils/deliveryOptions.js";
import { placeText } from "./deliveryNotifier.js";

export const whatsappAlertsEnabled = () => isWhatsAppConfigured();

const TEXTS = {
    en: {
        heading: (request) => (request.errand?.buy ? "New “buy for me” errand" : request.kind === "intercity" ? "New delivery to a nearby town" : "New delivery request"),
        when: (request) => (request.when === "scheduled" ? `on ${new Date(request.scheduledAt).toLocaleString("en-GB", { timeZone: "Africa/Casablanca" })}` : "as soon as possible"),
    },
    fr: {
        heading: (request) => (request.errand?.buy ? "Nouvelle course « achète pour moi »" : request.kind === "intercity" ? "Nouvelle livraison vers une ville proche" : "Nouvelle demande de livraison"),
        when: (request) => (request.when === "scheduled" ? `le ${new Date(request.scheduledAt).toLocaleString("fr-FR", { timeZone: "Africa/Casablanca" })}` : "dès que possible"),
    },
    ar: {
        heading: (request) => (request.errand?.buy ? "طلب شراء وتوصيل جديد" : request.kind === "intercity" ? "توصيل جديد لمدينة قريبة" : "طلب توصيل جديد"),
        when: (request) => (request.when === "scheduled" ? `يوم ${new Date(request.scheduledAt).toLocaleString("ar-MA", { timeZone: "Africa/Casablanca" })}` : "في أقرب وقت"),
    },
};
const langOf = (value) => (["fr", "ar"].includes(value) ? value : "en");

/** Couriers who may get a WhatsApp now (pure, tested). */
export function dueForExternalAlert(profiles = [], now = new Date(), { whatsapp = whatsappAlertsEnabled() } = {}) {
    const since = now.getTime() - LIMITS.externalAlertMinutes * 60000;
    return profiles.filter((profile) => whatsapp && profile.alerts?.whatsapp && (!profile.lastExternalAlertAt || new Date(profile.lastExternalAlertAt).getTime() < since));
}

export async function sendExternalDeliveryAlerts(request, couriers = [], deps = {}) {
    const { now = new Date(), ProfileModel = CourierProfile, UserModel = User, sendWhatsApp = sendWhatsAppAlert, whatsapp = whatsappAlertsEnabled() } = deps;
    const summary = { whatsapp: 0 };
    if (!couriers.length || !whatsapp) return summary;

    const profiles = await ProfileModel.find({ _id: { $in: couriers.map((item) => item._id) } }).select("userId alerts lastExternalAlertAt").lean();
    const due = dueForExternalAlert(profiles, now, { whatsapp });
    if (!due.length) return summary;
    const users = await UserModel.find({ _id: { $in: due.map((profile) => profile.userId) } })
        .select("language phoneNumber phoneVerified whatsappNumber whatsappVerified accountStatus")
        .lean();
    const userOf = new Map(users.map((user) => [String(user._id), user]));
    const frontend = (process.env.FRONTEND_URL || "https://multi-services-frontend.vercel.app").replace(/\/$/, "");
    const url = `${frontend}/delivery-man/requests/${request._id}`;
    const route = `${placeText(request.pickup)} → ${placeText(request.destination)}`;

    await Promise.allSettled(
        due.map(async (profile) => {
            const user = userOf.get(String(profile.userId));
            if (!user || (user.accountStatus && user.accountStatus !== "active")) return;
            const wa = getUserWhatsApp(user);
            if (!wa.verified) return;
            const text = TEXTS[langOf(user.language)];
            try {
                const result = await sendWhatsApp({
                    to: wa.number,
                    language: user.language,
                    heading: text.heading(request),
                    title: route,
                    details: `${text.when(request)}${request.weightKg ? ` · ${request.weightKg} kg` : ""}`,
                    url,
                });
                if (result?.sent) {
                    summary.whatsapp += 1;
                    await ProfileModel.updateOne({ _id: profile._id }, { $set: { lastExternalAlertAt: now } });
                }
            } catch (error) {
                console.error("[Courier] WhatsApp alert failed:", error.message);
            }
        })
    );
    return summary;
}
