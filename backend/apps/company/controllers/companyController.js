// backend/apps/company/controllers/companyController.js
//
// Company and agency pages (one per owner account), the directory, the map
// and saved companies. A page shows the services, the addresses (each one
// optionally on the map), the contacts the company chose to show and its
// social media.
//   GET    /api/company/options                 choices of the forms
//   GET    /api/company/me                      my page + prefill + my account numbers
//   PUT    /api/company/me                      publish / update (multipart: "data" JSON + gallery "images")
//   PUT    /api/company/me/logo | /me/cover     one image ("image")
//   DELETE /api/company/me                      delete my page
//   PATCH  /api/company/me/visibility           { status: "active" | "hidden" }
//   POST   /api/company/me/verification         { ice, rc, legalName } (+ optional "image" of the document)
//   GET    /api/company/me/summary              counters (saved companies, my page)
//   GET    /api/company/companies               directory (search, filters, sort, pages, ?saved=true)
//   GET    /api/company/companies/map           addresses on the map ?lat&lng&radius | ?city
//   GET    /api/company/companies/:id           public page (+ listings in the other services)
//   POST   /api/company/companies/:id/contact   counts a click on call / WhatsApp / email / site / social
//   GET    /api/company/saved/ids ; PUT / DELETE /saved/:companyId

import mongoose from "mongoose";

import CompanyProfile from "../models/CompanyProfile.js";
import CompanySaved from "../models/CompanySaved.js";
import User from "../../main/models/User.js";
import { createImageUpload } from "../../main/middleware/imageUpload.js";
import { OWNER_CONTACT_FIELDS, contactFromOwner } from "../../main/utils/ownerContact.js";
import { hideSuspended, isHiddenForRequester, isRequesterAdmin } from "../../main/services/accountStatus.js";
import { getProviderProfiles, getPublicListings } from "../../main/services/serviceRegistry.js";
import { areaCondition, cleanPoint, distanceKm, escapeRegex } from "../../main/utils/places.js";
import { COMPANY_CATEGORIES, COMPANY_KINDS, CONTACT_CHANNELS, LANGUAGES, LIMITS, PRICE_TYPES, SERVICE_AREAS, SOCIAL_NETWORKS, TEAM_SIZES } from "../utils/companyOptions.js";
import { buildCompanyProfile, buildVerification, moroccoClock, normalize, openNow } from "../utils/companyValidation.js";
import { contactOf, hasReachableContact, socialsOf, visibilityOf } from "../../main/utils/businessPage.js";

export const galleryImages = createImageUpload({ folder: "multi-services/company-images", field: "images", maxFiles: LIMITS.maxImages });
export const brandImage = createImageUpload({ folder: "multi-services/company-brand", field: "image", maxFiles: 1 });
export const verificationImage = createImageUpload({ folder: "multi-services/company-verification", field: "image", maxFiles: 1 });

export const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || "")) && /^[a-f\d]{24}$/i.test(String(value));
export const sameUser = (a, b) => Boolean(a && b) && String(a) === String(b);
const badRequest = (res, errors) => res.status(400).json({ success: false, message: Object.values(errors)[0], errors });
const notFound = (res) => res.status(404).json({ success: false, message: "Company not found." });
const NO_PAGE = "Publish your company page first.";
const BLOCKED = "Your company page was blocked by the team. Contact us if you think it is a mistake.";
const CONTACT_REQUIRED = "Show at least one way to reach you: a phone, WhatsApp, an email, a website or a social media page.";

/** The page of this user (he owns it). */
export async function companyOfUser(userId, { lean = true } = {}) {
    if (!userId) return null;
    const query = CompanyProfile.findOne({ ownerId: userId });
    return lean ? query.lean() : query;
}

export const ownsCompany = (company, userId) => Boolean(company && userId && sameUser(company.ownerId, userId));

/* --------------------------------------------------
   Contacts (each one shown or hidden by the company)
-------------------------------------------------- */

export { contactOf, hasReachableContact, socialsOf, visibilityOf };

/* --------------------------------------------------
   Views
-------------------------------------------------- */

const imageView = (image) => (image?.path ? { path: image.path } : null);

const branchView = (branch, now, showPhone = true) => ({
    name: branch.name || "",
    city: branch.city,
    address: branch.address || "",
    lat: branch.lat ?? null,
    lng: branch.lng ?? null,
    phone: showPhone ? branch.phone || "" : "",
    hours: (branch.hours || []).map((item) => ({ day: item.day, open: item.open, close: item.close })),
    openNow: openNow(branch.hours || [], now),
    main: Boolean(branch.main),
});

const serviceView = (service) => ({
    id: String(service._id),
    title: service.title,
    description: service.description || "",
    priceType: service.priceType,
    price: service.price ?? null,
});

/** Card / page view. The ICE / RC numbers and the hidden contacts only for the owner. */
export function toCompanyView(profile, { now = new Date(), mine = false, compact = false } = {}) {
    if (!profile) return null;
    const visibility = visibilityOf(profile);
    const branches = (profile.branches || []).map((branch) => branchView(branch, now, mine || visibility.phone));
    const verification = profile.verification || {};
    return {
        id: String(profile._id),
        ownerId: String(profile.ownerId),
        name: profile.name,
        kind: profile.kind,
        category: profile.category,
        subServices: profile.subServices || [],
        tagline: profile.tagline || "",
        logo: imageView(profile.logo),
        cover: imageView(profile.cover),
        baseCity: profile.baseCity,
        serviceArea: profile.serviceArea,
        serviceCities: profile.serviceCities || [],
        verified: verification.status === "verified",
        openNow: branches[0]?.openNow ?? null,
        onMap: branches.some((branch) => branch.lat != null),
        servicesCount: (profile.services || []).length,
        serviceTitles: (profile.services || []).slice(0, 4).map((service) => service.title),
        priceFrom: (profile.services || []).filter((service) => service.price != null && service.priceType !== "quote").reduce((min, service) => (min === null || service.price < min ? service.price : min), null),
        mainBranch: branches[0] || null,
        socials: socialsOf(profile),
        status: profile.status,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        ...(compact
            ? {}
            : {
                  description: profile.description || "",
                  foundedYear: profile.foundedYear ?? null,
                  teamSize: profile.teamSize || "",
                  languages: profile.languages || [],
                  website: profile.website || "",
                  images: (profile.images || []).map((image) => ({ path: image.path, ...(mine ? { filename: image.filename } : {}) })),
                  branches,
                  services: (profile.services || []).map(serviceView),
              }),
        ...(mine
            ? {
                  email: profile.email || "",
                  businessPhone: profile.businessPhone || "",
                  contactVisibility: visibility,
                  views: profile.views || 0,
                  contactClicks: profile.contactClicks || 0,
                  verification: {
                      status: verification.status || "none",
                      ice: verification.ice || "",
                      rc: verification.rc || "",
                      legalName: verification.legalName || "",
                      note: verification.note || "",
                      requestedAt: verification.requestedAt || null,
                      checkedAt: verification.checkedAt || null,
                      hasDocument: Boolean(verification.document?.path),
                  },
              }
            : {}),
    };
}

/* --------------------------------------------------
   Options
-------------------------------------------------- */

export const getCompanyOptions = (req, res) =>
    res.status(200).json({
        success: true,
        options: {
            kinds: COMPANY_KINDS,
            categories: COMPANY_CATEGORIES,
            teamSizes: TEAM_SIZES,
            languages: LANGUAGES,
            serviceAreas: SERVICE_AREAS,
            contactChannels: CONTACT_CHANNELS,
            socialNetworks: SOCIAL_NETWORKS,
            priceTypes: PRICE_TYPES,
            limits: LIMITS,
        },
    });

/* --------------------------------------------------
   My page
-------------------------------------------------- */

export const getMyCompany = async (req, res) => {
    try {
        const [company, user] = await Promise.all([companyOfUser(req.user.userId), User.findById(req.user.userId).select(`${OWNER_CONTACT_FIELDS} city`).lean()]);
        const account = user ? contactFromOwner(user) : null;
        const saves = company ? await CompanySaved.countDocuments({ companyId: company._id }) : 0;
        return res.status(200).json({
            success: true,
            company: company ? { ...toCompanyView(company, { mine: true }), saves } : null,
            prefill: { name: [user?.firstName, user?.lastName].filter(Boolean).join(" "), city: user?.city || "" },
            // The account numbers the page can show (changed in Settings).
            account: account && { phone: account.phone, whatsappNumber: account.whatsappNumber, verified: account.contactVerified },
        });
    } catch (error) {
        console.error("[Company] Mine error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your company page." });
    }
};

export function readFormData(req) {
    const raw = req.body?.data;
    if (typeof raw === "string") {
        try {
            return JSON.parse(raw);
        } catch {
            return null;
        }
    }
    return req.body || {};
}

/** Keep the ids of the services that already exist. */
function mergeServices(previous = [], next = []) {
    const known = new Set(previous.map((service) => String(service._id)));
    return next.map((service) => {
        const { _id, ...rest } = service;
        return _id && known.has(String(_id)) ? { _id, ...rest } : rest;
    });
}

export const saveMyCompany = async (req, res) => {
    let uploaded = [];
    try {
        const body = readFormData(req);
        if (!body) return res.status(400).json({ success: false, message: "Invalid form data." });
        const { data, errors } = buildCompanyProfile(body);
        if (Object.keys(errors).length) return badRequest(res, errors);

        const user = await User.findById(req.user.userId).select(OWNER_CONTACT_FIELDS).lean();
        if (!user) return res.status(404).json({ success: false, message: "Account not found." });
        if (!hasReachableContact(contactOf(data, user))) return res.status(400).json({ success: false, code: "CONTACT_REQUIRED", message: CONTACT_REQUIRED, errors: { contact: CONTACT_REQUIRED } });

        let profile = await companyOfUser(req.user.userId, { lean: false });
        if (profile?.status === "blocked") return res.status(403).json({ success: false, code: "COMPANY_BLOCKED", message: BLOCKED });

        // Gallery: the photos kept + the new files; the others are deleted after saving.
        const previous = (profile?.images || []).map((image) => ({ filename: image.filename, path: image.path }));
        const keep = new Set(data.keepImages);
        const kept = previous.filter((image) => keep.has(image.filename));
        const files = req.files || [];
        if (kept.length + files.length > LIMITS.maxImages) return badRequest(res, { images: `Add up to ${LIMITS.maxImages} photos.` });
        const dropped = previous.filter((image) => !kept.some((item) => item.filename === image.filename));
        if (files.length) uploaded = await galleryImages.uploadImages(files);

        const { keepImages: _keep, ...fields } = data;
        if (!profile) profile = new CompanyProfile({ ownerId: req.user.userId });
        profile.set({ ...fields, services: mergeServices(profile.services || [], fields.services), images: [...kept, ...uploaded] });
        await profile.save();
        uploaded = [];
        if (dropped.length) galleryImages.deleteImages(dropped).catch(() => {});

        return res.status(200).json({ success: true, company: toCompanyView(profile.toObject(), { mine: true }) });
    } catch (error) {
        if (uploaded.length) await galleryImages.deleteImages(uploaded).catch(() => {});
        console.error("[Company] Save error:", error);
        return res.status(500).json({ success: false, message: "Unable to save your company page." });
    }
};

/** PUT /me/logo and /me/cover — one image ("image"), or { remove: true }. */
export const setBrandImage = (field) => async (req, res) => {
    let uploaded = [];
    try {
        const company = await companyOfUser(req.user.userId, { lean: false });
        if (!company) return res.status(404).json({ success: false, message: NO_PAGE });
        const old = company[field]?.filename ? { filename: company[field].filename, path: company[field].path } : null;
        const remove = req.body?.remove === true || req.body?.remove === "true";
        if (!remove && !req.files?.length) return res.status(400).json({ success: false, message: "Add an image." });
        if (!remove) uploaded = await brandImage.uploadImages(req.files.slice(0, 1));
        company[field] = remove ? null : uploaded[0];
        await company.save();
        uploaded = [];
        if (old) brandImage.deleteImages([old]).catch(() => {});
        return res.status(200).json({ success: true, [field]: imageView(company[field]) });
    } catch (error) {
        if (uploaded.length) await brandImage.deleteImages(uploaded).catch(() => {});
        console.error(`[Company] ${field} error:`, error);
        return res.status(500).json({ success: false, message: "Unable to save the image." });
    }
};

export const setMyVisibility = async (req, res) => {
    try {
        const status = req.body?.status === "hidden" ? "hidden" : "active";
        const company = await companyOfUser(req.user.userId);
        if (!company) return res.status(404).json({ success: false, message: NO_PAGE });
        if (company.status === "blocked") return res.status(403).json({ success: false, code: "COMPANY_BLOCKED", message: BLOCKED });
        await CompanyProfile.updateOne({ _id: company._id }, { $set: { status } });
        return res.status(200).json({ success: true, status });
    } catch (error) {
        console.error("[Company] Visibility error:", error);
        return res.status(500).json({ success: false, message: "Unable to change the visibility." });
    }
};

/** POST /me/verification — asks for the "Verified business" badge (optional). */
export const requestVerification = async (req, res) => {
    let uploaded = [];
    try {
        const company = await companyOfUser(req.user.userId, { lean: false });
        if (!company) return res.status(404).json({ success: false, message: NO_PAGE });
        if (company.verification?.status === "verified") return res.status(400).json({ success: false, message: "Your business is already verified." });
        const { data, errors } = buildVerification(req.body || {});
        if (Object.keys(errors).length) return badRequest(res, errors);
        const old = company.verification?.document?.filename ? { ...company.verification.document } : null;
        if (req.files?.length) uploaded = await verificationImage.uploadImages(req.files.slice(0, 1));
        company.verification = {
            ...data,
            status: "pending",
            document: uploaded[0] || company.verification?.document || null,
            note: "",
            requestedAt: new Date(),
            checkedAt: null,
        };
        await company.save();
        if (uploaded.length && old) verificationImage.deleteImages([old]).catch(() => {});
        uploaded = [];
        return res.status(200).json({ success: true, verification: toCompanyView(company.toObject(), { mine: true }).verification });
    } catch (error) {
        if (uploaded.length) await verificationImage.deleteImages(uploaded).catch(() => {});
        console.error("[Company] Verification error:", error);
        return res.status(500).json({ success: false, message: "Unable to send your verification." });
    }
};

/** Deleting the page: images and saves too. */
export async function removeCompanyProfile(profile) {
    if (!profile) return;
    await CompanyProfile.deleteOne({ _id: profile._id });
    await CompanySaved.deleteMany({ companyId: profile._id });
    const images = [...(profile.images || []), profile.logo, profile.cover].filter((image) => image?.filename);
    if (images.length) galleryImages.deleteImages(images).catch(() => {});
    if (profile.verification?.document?.filename) verificationImage.deleteImages([profile.verification.document]).catch(() => {});
}

export const deleteMyCompany = async (req, res) => {
    try {
        const company = await companyOfUser(req.user.userId);
        if (!company) return res.status(404).json({ success: false, message: NO_PAGE });
        await removeCompanyProfile(company);
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("[Company] Delete error:", error);
        return res.status(500).json({ success: false, message: "Unable to delete your company page." });
    }
};

/** GET /me/summary — counters for the menu. */
export const getMySummary = async (req, res) => {
    try {
        const userId = req.user.userId;
        const [company, saved] = await Promise.all([companyOfUser(userId), CompanySaved.countDocuments({ userId })]);
        const saves = company ? await CompanySaved.countDocuments({ companyId: company._id }) : 0;
        return res.status(200).json({
            success: true,
            counts: { saved, views: company?.views || 0, contactClicks: company?.contactClicks || 0, saves },
            hasCompany: Boolean(company),
        });
    } catch (error) {
        console.error("[Company] Summary error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your counters." });
    }
};

/* --------------------------------------------------
   Directory
-------------------------------------------------- */

/** Companies that work in this city (their city, an address there, their region list, or anywhere). */
export function worksInCityCondition(city) {
    const area = areaCondition(city);
    return {
        $or: [{ baseCity: area }, { "branches.city": area }, { serviceArea: "region", serviceCities: area }, { serviceArea: { $in: ["nationwide", "online"] } }],
    };
}

const MAX_LIMIT = 48;
const yesParam = (value) => value === "true" || value === "1";

/** MongoDB filter of the directory (pure, tested). q searches the name, the services and the specialities. */
export function buildCompanyListQuery(query = {}, now = new Date()) {
    const filter = { status: "active" };
    const and = [];
    const city = String(query.city || "").trim().slice(0, 60);
    if (city) and.push(worksInCityCondition(city));
    if (COMPANY_CATEGORIES.includes(query.category)) filter.category = query.category;
    const kinds = String(query.kind || "").split(",").filter((kind) => COMPANY_KINDS.includes(kind));
    if (kinds.length) filter.kind = { $in: kinds };
    if (yesParam(query.verified)) filter["verification.status"] = "verified";
    if (LANGUAGES.includes(query.language)) filter.languages = query.language;
    if (yesParam(query.onMap)) filter["branches.lat"] = { $ne: null };
    if (yesParam(query.openNow)) {
        // Opening hours are "HH:MM" strings: they compare in order.
        const clock = moroccoClock(now);
        const hour = `${String(Math.floor(clock.minutes / 60)).padStart(2, "0")}:${String(clock.minutes % 60).padStart(2, "0")}`;
        filter["branches.0.hours"] = { $elemMatch: { day: clock.day, open: { $lte: hour }, close: { $gt: hour } } };
    }
    normalize(query.q || "")
        .trim()
        .slice(0, 80)
        .split(/\s+/)
        .filter((word) => word.length > 1)
        .slice(0, 6)
        .forEach((word) => and.push({ searchText: { $regex: escapeRegex(word) } }));
    if (and.length) filter.$and = and;
    return filter;
}

const LIST_SORTS = {
    relevance: { verifiedFirst: -1, views: -1, updatedAt: -1, _id: -1 },
    newest: { createdAt: -1, _id: -1 },
    popular: { views: -1, _id: -1 },
    name: { name: 1, _id: 1 },
};

export async function savedIdsOf(userId) {
    if (!userId) return new Set();
    const rows = await CompanySaved.find({ userId }).select("companyId").lean();
    return new Set(rows.map((row) => String(row.companyId)));
}

const HIDDEN_FIELDS = { searchText: 0, "verification.ice": 0, "verification.rc": 0, "verification.document": 0 };

export const listCompanies = async (req, res) => {
    try {
        const now = new Date();
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const sort = LIST_SORTS[req.query.sort] || LIST_SORTS.relevance;
        const filter = buildCompanyListQuery(req.query, now);
        const viewerId = req.user?.userId || null;
        const saved = await savedIdsOf(viewerId);
        if (yesParam(req.query.saved)) {
            if (!viewerId) return res.status(200).json({ success: true, companies: [], pagination: { page, limit, total: 0, totalPages: 1 } });
            filter._id = { $in: [...saved].map((id) => new mongoose.Types.ObjectId(id)) };
        }
        const match = await hideSuspended(filter, "ownerId");
        const [result] = await CompanyProfile.aggregate([
            { $match: match },
            { $addFields: { verifiedFirst: { $cond: [{ $eq: ["$verification.status", "verified"] }, 1, 0] } } },
            { $sort: sort },
            { $facet: { items: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: HIDDEN_FIELDS }], total: [{ $count: "count" }] } },
        ]);
        const rows = result?.items || [];
        const total = result?.total?.[0]?.count || 0;
        return res.status(200).json({
            success: true,
            companies: rows.map((row) => ({ ...toCompanyView(row, { now, compact: true }), isSaved: saved.has(String(row._id)) })),
            pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        });
    } catch (error) {
        console.error("[Company] List error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the companies." });
    }
};

/* --------------------------------------------------
   Map: the addresses with a point
-------------------------------------------------- */

const MAP_LIMIT = 400;
const MAP_RADIUS = { default: 10, max: 60 };

export const listCompanyMap = async (req, res) => {
    try {
        const now = new Date();
        const point = cleanPoint({ lat: req.query.lat, lng: req.query.lng });
        const radiusKm = Math.min(MAP_RADIUS.max, Math.max(1, Number(req.query.radius) || MAP_RADIUS.default));
        const city = String(req.query.city || "").trim().slice(0, 60);
        if (!point && !city) return res.status(200).json({ success: true, markers: [] });
        const filter = buildCompanyListQuery({ category: req.query.category, verified: req.query.verified, openNow: req.query.openNow, q: req.query.q }, now);
        if (point) {
            const dLat = radiusKm / 111;
            const dLng = radiusKm / (111 * Math.cos((point.lat * Math.PI) / 180));
            filter.branches = { $elemMatch: { lat: { $gte: point.lat - dLat, $lte: point.lat + dLat }, lng: { $gte: point.lng - dLng, $lte: point.lng + dLng } } };
        } else {
            filter["branches.city"] = areaCondition(city);
        }
        const rows = await CompanyProfile.find(await hideSuspended(filter, "ownerId")).select("-searchText -verification.ice -verification.rc -verification.document").limit(MAP_LIMIT).lean();
        const markers = [];
        for (const row of rows) {
            const company = toCompanyView(row, { now, compact: true });
            (row.branches || []).forEach((branch, index) => {
                if (branch.lat == null || branch.lng == null) return;
                const distance = point ? distanceKm(point, branch) : null;
                if (point && distance > radiusKm) return;
                markers.push({ key: `${row._id}-${index}`, branch: index, lat: branch.lat, lng: branch.lng, city: branch.city, address: branch.address || "", name: branch.name || "", openNow: openNow(branch.hours || [], now), distanceKm: distance, company });
            });
        }
        markers.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
        return res.status(200).json({ success: true, center: point, radiusKm: point ? radiusKm : null, markers });
    } catch (error) {
        console.error("[Company] Map error:", error);
        return res.status(500).json({ success: false, message: "Unable to load the map." });
    }
};

/* --------------------------------------------------
   Public page
-------------------------------------------------- */

export const getCompany = async (req, res) => {
    try {
        if (!isId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid company." });
        const profile = await CompanyProfile.findById(req.params.id).lean();
        if (!profile || (await isHiddenForRequester(profile.ownerId, req))) return notFound(res);
        const isOwner = ownsCompany(profile, req.user?.userId);
        if (profile.status !== "active" && !isOwner && !(await isRequesterAdmin(req))) return notFound(res);

        const [owner, isSaved, listings, profiles] = await Promise.all([
            User.findById(profile.ownerId).select(OWNER_CONTACT_FIELDS).lean(),
            req.user?.userId ? CompanySaved.exists({ userId: req.user.userId, companyId: profile._id }) : null,
            getPublicListings(profile.ownerId, { limit: 6 }).catch(() => []),
            getProviderProfiles(profile.ownerId).catch(() => []),
        ]);
        if (!owner) return notFound(res);
        if (!isOwner) CompanyProfile.updateOne({ _id: profile._id }, { $inc: { views: 1 } }).catch(() => {});
        return res.status(200).json({
            success: true,
            company: {
                ...toCompanyView(profile),
                isOwner,
                isSaved: Boolean(isSaved),
                listings,
                profiles,
                contact: contactOf(profile, owner),
            },
        });
    } catch (error) {
        console.error("[Company] Details error:", error);
        return res.status(500).json({ success: false, message: "Unable to load this company." });
    }
};

/** POST /companies/:id/contact — a visitor clicked call / WhatsApp / email / site / social. */
export const countContact = async (req, res) => {
    try {
        if (!isId(req.params.id)) return notFound(res);
        const profile = await CompanyProfile.findById(req.params.id).select("ownerId").lean();
        if (profile && !ownsCompany(profile, req.user?.userId)) await CompanyProfile.updateOne({ _id: profile._id }, { $inc: { contactClicks: 1 } });
        return res.status(200).json({ success: true });
    } catch {
        return res.status(200).json({ success: true });
    }
};

/* --------------------------------------------------
   Saved companies
-------------------------------------------------- */

export const listSavedIds = async (req, res) => {
    try {
        return res.status(200).json({ success: true, ids: [...(await savedIdsOf(req.user.userId))] });
    } catch (error) {
        console.error("[Company] Saved ids error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your saved companies." });
    }
};

export const setSaved = async (req, res) => {
    try {
        if (!isId(req.params.companyId)) return res.status(400).json({ success: false, message: "Invalid company." });
        if (req.method === "DELETE") {
            await CompanySaved.deleteOne({ userId: req.user.userId, companyId: req.params.companyId });
            return res.status(200).json({ success: true, isSaved: false });
        }
        const profile = await CompanyProfile.findById(req.params.companyId).select("ownerId status").lean();
        if (!profile || profile.status !== "active") return notFound(res);
        if (ownsCompany(profile, req.user.userId)) return res.status(400).json({ success: false, message: "This is your own company." });
        await CompanySaved.updateOne({ userId: req.user.userId, companyId: profile._id }, { $setOnInsert: { userId: req.user.userId, companyId: profile._id } }, { upsert: true });
        return res.status(200).json({ success: true, isSaved: true });
    } catch (error) {
        console.error("[Company] Save company error:", error);
        return res.status(500).json({ success: false, message: "Unable to change your saved companies." });
    }
};
