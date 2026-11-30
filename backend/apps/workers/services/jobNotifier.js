// backend/apps/workers/services/jobNotifier.js
//
// Who hears about job requests, and how:
//   - new request    -> workers whose profile matches (trade + city, online,
//                       not busy on the day, job alerts on):
//                         instant: in-app notification and/or email now
//                         daily:   one summary a day (runJobDigest)
//   - worker interested -> the client
//   - client chose a worker -> that worker (with the client's contact)
//   - request filled / cancelled -> the other interested workers
// Suspended accounts and accounts being deleted get nothing.

import WorkerProfile from "../models/WorkerProfile.js";
import WorkerJobRequest from "../models/WorkerJobRequest.js";
import WorkerJobResponse from "../models/WorkerJobResponse.js";
import User from "../../main/models/User.js";
import { createAndEmitNotification } from "../../main/services/NotificationService.js";
import { sendRequestContactEmail, sendRequestDigestEmail, sendRequestMatchEmail } from "../../main/services/emailService.js";
import { OTHER_TRADE, tradeById } from "../data/workerTrades.js";
import { MAX_RECIPIENTS } from "../utils/jobOptions.js";
import { escapeRegex, normalize } from "../utils/workerValidation.js";

export const jobPath = (id) => `/daily-worker/jobs/${id}`;
const SETTINGS_PATH = "/daily-worker/me";
const BOARD_PATH = "/daily-worker/jobs/for-me";

const TEXTS = {
    en: {
        match: "New job for you: {{title}}",
        digest: "{{count}} new job request(s) for you",
        response: "{{name}} is interested in your job",
        responseUpdated: "{{name}} updated their answer",
        requestUpdated: "The client updated a job you answered",
        chosen: "You were chosen for a job",
        chosenMessage: "{{name}} chose you for \"{{title}}\". Their contact details are on the request.",
        filled: "Job taken",
        filledMessage: "The client found a worker for \"{{title}}\". Thank you for your answer.",
        cancelled: "Job cancelled",
        cancelledMessage: "The client cancelled \"{{title}}\".",
        budgetQuote: "Price: send your quote",
        budgetDay: "Budget: {{amount}} MAD / day",
        budgetJob: "Budget: {{amount}} MAD for the job",
    },
    fr: {
        match: "Nouveau travail pour vous : {{title}}",
        digest: "{{count}} nouvelle(s) demande(s) de travail pour vous",
        response: "{{name}} est intéressé par votre demande",
        responseUpdated: "{{name}} a modifié sa réponse",
        requestUpdated: "Le client a modifié une demande à laquelle vous avez répondu",
        chosen: "Vous avez été choisi pour un travail",
        chosenMessage: "{{name}} vous a choisi pour « {{title}} ». Ses coordonnées sont sur la demande.",
        filled: "Travail attribué",
        filledMessage: "Le client a trouvé un artisan pour « {{title}} ». Merci pour votre réponse.",
        cancelled: "Demande annulée",
        cancelledMessage: "Le client a annulé « {{title}} ».",
        budgetQuote: "Prix : envoyez votre devis",
        budgetDay: "Budget : {{amount}} MAD / jour",
        budgetJob: "Budget : {{amount}} MAD pour le travail",
    },
    ar: {
        match: "عمل جديد لك: {{title}}",
        digest: "{{count}} طلب عمل جديد لك",
        response: "{{name}} مهتم بطلبك",
        responseUpdated: "عدّل {{name}} ردّه",
        requestUpdated: "عدّل الزبون طلبًا رددت عليه",
        chosen: "تم اختيارك لعمل",
        chosenMessage: "اختارك {{name}} لـ «{{title}}». معلومات الاتصال موجودة في الطلب.",
        filled: "تم إسناد العمل",
        filledMessage: "وجد الزبون حرفيًا لـ «{{title}}». شكرًا على ردك.",
        cancelled: "تم إلغاء الطلب",
        cancelledMessage: "ألغى الزبون «{{title}}».",
        budgetQuote: "الثمن: أرسل عرضك",
        budgetDay: "الميزانية: {{amount}} درهم / اليوم",
        budgetJob: "الميزانية: {{amount}} درهم للعمل",
    },
};

const lang = (language) => (TEXTS[String(language || "").slice(0, 2)] ? String(language).slice(0, 2) : "en");
export const text = (language, key, values = {}) =>
    Object.entries(values).reduce((result, [name, value]) => result.replaceAll(`{{${name}}}`, String(value)), TEXTS[lang(language)][key]);

export function budgetText(request, language) {
    if (request.budgetType === "day" && request.budget) return text(language, "budgetDay", { amount: request.budget });
    if (request.budgetType === "job" && request.budget) return text(language, "budgetJob", { amount: request.budget });
    return text(language, "budgetQuote");
}

const exact = (value) => new RegExp(`^${escapeRegex(String(value || "").trim())}$`, "i");
const emailsOn = (user) => Boolean(user?.email) && user.notificationPreferences?.email?.enabled !== false;
const fullName = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "—";

/** Worker profiles a request is for (same rule for notifications and "Jobs for me"). */
export function recipientsFilter(request, now = new Date()) {
    const day = request.dateMode === "date" && request.date ? new Date(request.date) : now;
    const and = [
        // City: he works there, or everywhere.
        { $or: [{ coverage: "morocco" }, { cities: exact(request.city) }, { baseCity: exact(request.city) }] },
        // Not busy on the job day.
        { $or: [{ "availability.status": { $ne: "busy" } }, { "availability.busyUntil": { $ne: null, $lt: day } }] },
    ];
    if (request.trade === OTHER_TRADE) {
        // A typed trade: workers whose words contain every word of it.
        const words = normalize(request.customTrade).split(/\s+/).filter((word) => word.length > 2).slice(0, 4);
        and.push(words.length ? { $and: words.map((word) => ({ searchText: { $regex: escapeRegex(word) } })) } : { trades: OTHER_TRADE });
    } else {
        and.push({ trades: request.trade });
    }
    return {
        status: "active",
        userId: { $nin: [request.userId, ...(request.excludeUserIds || [])] },
        "jobAlerts.enabled": { $ne: false },
        $and: and,
    };
}

/** Does a request match one worker profile? (same rules, in JS) */
export function requestMatchesProfile(request, profile, now = new Date()) {
    if (!profile || profile.status !== "active" || profile.jobAlerts?.enabled === false) return false;
    if (String(profile.userId) === String(request.userId)) return false;
    const city = String(request.city || "").toLowerCase();
    const cityOk =
        profile.coverage === "morocco" ||
        String(profile.baseCity || "").toLowerCase() === city ||
        (profile.cities || []).some((item) => String(item).toLowerCase() === city);
    if (!cityOk) return false;
    const day = request.dateMode === "date" && request.date ? new Date(request.date) : now;
    if (profile.availability?.status === "busy" && !(profile.availability.busyUntil && new Date(profile.availability.busyUntil) < day)) return false;
    if (request.trade === OTHER_TRADE) {
        const words = normalize(request.customTrade).split(/\s+/).filter((word) => word.length > 2).slice(0, 4);
        return words.length ? words.every((word) => String(profile.searchText || "").includes(word)) : (profile.trades || []).includes(OTHER_TRADE);
    }
    return (profile.trades || []).includes(request.trade);
}

export const requestTitle = (request) => request.title || tradeById(request.trade)?.en || request.customTrade || "Job";

const RECIPIENT_USER_FIELDS = "email language notificationPreferences accountStatus scheduledDeletionAt";
const usable = (user) => user && user.accountStatus !== "suspended" && !user.scheduledDeletionAt;

/** New request: notify the matching workers (instant ones now). */
export async function notifyJobRecipients(request, io, deps = {}) {
    const {
        ProfileModel = WorkerProfile,
        UserModel = User,
        RequestModel = WorkerJobRequest,
        notify = createAndEmitNotification,
        sendEmail = sendRequestMatchEmail,
        now = new Date(),
    } = deps;
    const summary = { recipients: 0, instant: 0, daily: 0, notifications: 0, emails: 0 };
    if (!request?._id || request.status !== "open") return summary;

    const profiles = await ProfileModel.find(recipientsFilter(request, now)).select("userId jobAlerts").limit(MAX_RECIPIENTS).lean();
    const users = await UserModel.find({ _id: { $in: profiles.map((profile) => profile.userId) } }).select(RECIPIENT_USER_FIELDS).lean();
    const byId = new Map(users.filter(usable).map((user) => [String(user._id), user]));

    await Promise.allSettled(
        profiles.map(async (profile) => {
            const user = byId.get(String(profile.userId));
            if (!user) return;
            summary.recipients += 1;
            if (profile.jobAlerts?.frequency === "daily") {
                summary.daily += 1;
                return;
            }
            summary.instant += 1;
            const title = requestTitle(request);
            if (profile.jobAlerts?.notification !== false) {
                await notify(io, {
                    userId: user._id,
                    type: "worker_job_match",
                    title: text(user.language, "match", { title }).slice(0, 120),
                    message: [request.city, budgetText(request, user.language)].filter(Boolean).join(" · "),
                    link: jobPath(request._id),
                    data: { requestId: String(request._id), trade: request.trade },
                });
                summary.notifications += 1;
            }
            if (profile.jobAlerts?.email !== false && emailsOn(user)) {
                await sendEmail({
                    to: user.email,
                    language: user.language,
                    requestId: String(request._id),
                    path: jobPath(request._id),
                    title,
                    budget: budgetText(request, user.language),
                    message: String(request.description || "").slice(0, 280),
                    settingsPath: SETTINGS_PATH,
                });
                summary.emails += 1;
            }
        })
    );

    // After an edit only new workers are notified: add them to the count.
    const count = request.excludeUserIds ? { $inc: { notifiedCount: summary.recipients } } : { $set: { notifiedCount: summary.recipients } };
    await RequestModel.updateOne({ _id: request._id }, count).catch(() => {});
    return summary;
}

/** Once a day: one summary for the workers who chose "daily". */
export async function runJobDigest({ io, now = new Date() } = {}, deps = {}) {
    const {
        ProfileModel = WorkerProfile,
        UserModel = User,
        RequestModel = WorkerJobRequest,
        notify = createAndEmitNotification,
        sendEmail = sendRequestDigestEmail,
    } = deps;
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const requests = await RequestModel.find({ status: "open", digestSentAt: null, createdAt: { $gte: since } }).lean();
    const byUser = new Map();

    for (const request of requests) {
        const profiles = await ProfileModel.find({ ...recipientsFilter(request, now), "jobAlerts.frequency": "daily" })
            .select("userId jobAlerts")
            .limit(MAX_RECIPIENTS)
            .lean();
        for (const profile of profiles) {
            const key = String(profile.userId);
            if (!byUser.has(key)) byUser.set(key, { profile, requests: [] });
            byUser.get(key).requests.push(request);
        }
    }

    const users = await UserModel.find({ _id: { $in: [...byUser.keys()] } }).select(RECIPIENT_USER_FIELDS).lean();
    const summary = { requests: requests.length, workers: 0, notifications: 0, emails: 0 };
    await Promise.allSettled(
        users.filter(usable).map(async (user) => {
            const { profile, requests: list } = byUser.get(String(user._id));
            summary.workers += 1;
            if (profile.jobAlerts?.notification !== false) {
                await notify(io, {
                    userId: user._id,
                    type: "worker_job_digest",
                    title: text(user.language, "digest", { count: list.length }).slice(0, 120),
                    message: list.map((request) => requestTitle(request)).slice(0, 3).join(" · "),
                    link: BOARD_PATH,
                    data: { count: list.length },
                });
                summary.notifications += 1;
            }
            if (profile.jobAlerts?.email !== false && emailsOn(user)) {
                await sendEmail({
                    to: user.email,
                    language: user.language,
                    requests: list.map((request) => ({ id: String(request._id), path: jobPath(request._id), title: requestTitle(request), budget: budgetText(request, user.language) })),
                    boardPath: BOARD_PATH,
                    settingsPath: SETTINGS_PATH,
                });
                summary.emails += 1;
            }
        })
    );

    if (requests.length) await RequestModel.updateMany({ _id: { $in: requests.map((request) => request._id) } }, { $set: { digestSentAt: now } });
    return summary;
}

/** Requests whose date passed: "expired" (open ones only). */
export async function expireJobRequests({ now = new Date() } = {}, { RequestModel = WorkerJobRequest } = {}) {
    const result = await RequestModel.updateMany({ status: "open", expiresAt: { $lte: now } }, { $set: { status: "expired", statusChangedAt: now } });
    return { expired: result.modifiedCount || 0 };
}

/**
 * A worker is interested, or changed his answer: tell the client.
 * The link opens the request on that answer (?response=<id>).
 */
export async function notifyClientOfResponse({ request, worker, responseId, updated = false, io }, { UserModel = User, notify = createAndEmitNotification } = {}) {
    const client = await UserModel.findById(request.userId).select("language accountStatus scheduledDeletionAt").lean();
    if (!usable(client)) return;
    await notify(io, {
        userId: request.userId,
        type: updated ? "worker_job_response_updated" : "worker_job_response",
        title: text(client.language, updated ? "responseUpdated" : "response", { name: fullName(worker) }).slice(0, 120),
        message: requestTitle(request),
        link: `${jobPath(request._id)}${responseId ? `?response=${responseId}` : ""}`,
        data: { requestId: String(request._id), responseId: responseId ? String(responseId) : "" },
    });
}

/** The client edited his request: tell the workers who answered "interested". */
export async function notifyRequestUpdated({ request, io }, deps = {}) {
    const { ResponseModel = WorkerJobResponse, UserModel = User, notify = createAndEmitNotification } = deps;
    const responses = await ResponseModel.find({ requestId: request._id, decision: "interested" }).select("workerId").lean();
    if (!responses.length) return 0;
    const users = await UserModel.find({ _id: { $in: responses.map((response) => response.workerId) } }).select("language accountStatus scheduledDeletionAt").lean();
    await Promise.allSettled(
        users.filter(usable).map((user) =>
            notify(io, {
                userId: user._id,
                type: "worker_job_request_updated",
                title: text(user.language, "requestUpdated").slice(0, 120),
                message: requestTitle(request),
                link: jobPath(request._id),
                data: { requestId: String(request._id) },
            })
        )
    );
    return users.length;
}

/** The client chose a worker: notification + email with the client's contact. */
export async function notifyChosenWorker({ request, client, contact, workerId, io }, deps = {}) {
    const { UserModel = User, notify = createAndEmitNotification, sendEmail = sendRequestContactEmail } = deps;
    const worker = await UserModel.findById(workerId).select(RECIPIENT_USER_FIELDS).lean();
    if (!usable(worker)) return;
    const title = requestTitle(request);
    await notify(io, {
        userId: worker._id,
        type: "worker_job_chosen",
        title: text(worker.language, "chosen").slice(0, 120),
        message: text(worker.language, "chosenMessage", { name: fullName(client), title }),
        link: jobPath(request._id),
        data: { requestId: String(request._id) },
    });
    if (emailsOn(worker)) {
        await sendEmail({
            to: worker.email,
            language: worker.language,
            requestId: String(request._id),
            path: jobPath(request._id),
            seekerName: fullName(client),
            contact,
        }).catch((error) => console.error("[Workers] Chosen email failed:", error.message));
    }
}

/** Filled or cancelled: tell the interested workers who were not chosen. */
export async function notifyOthers({ request, kind, io }, deps = {}) {
    const { ResponseModel = WorkerJobResponse, UserModel = User, notify = createAndEmitNotification } = deps;
    const responses = await ResponseModel.find({ requestId: request._id, decision: "interested", status: "pending" }).select("workerId").lean();
    if (!responses.length) return 0;
    const users = await UserModel.find({ _id: { $in: responses.map((response) => response.workerId) } }).select("language accountStatus scheduledDeletionAt").lean();
    const title = requestTitle(request);
    await Promise.allSettled(
        users.filter(usable).map((user) =>
            notify(io, {
                userId: user._id,
                type: kind === "cancelled" ? "worker_job_cancelled" : "worker_job_filled",
                title: text(user.language, kind === "cancelled" ? "cancelled" : "filled"),
                message: text(user.language, kind === "cancelled" ? "cancelledMessage" : "filledMessage", { title }),
                link: jobPath(request._id),
                data: { requestId: String(request._id) },
            })
        )
    );
    return users.length;
}
