// backend/apps/company/controllers/admin/companyAdminController.js
//
// Admin of Services & Companies.
//   GET    /api/company/admin/statistics/:section?range=     overview
//   GET    /api/company/admin/companies?status&verification&q&page   pages (owner, category, verification)
//   PATCH  /api/company/admin/companies/:id                  { status: active | hidden | blocked }
//   PATCH  /api/company/admin/companies/:id/verification     { status: verified | rejected, note }

import CompanyProfile from "../../models/CompanyProfile.js";
import User from "../../../main/models/User.js";
import { getRangeWindow } from "../../../main/utils/analytics.js";
import { escapeRegex } from "../../../main/utils/places.js";
import { COMPANY_STAT_SECTIONS, computeCompanySection } from "../../services/companyStatistics.js";
import { isId } from "../companyController.js";
import { createAndEmitNotification } from "../../../main/services/NotificationService.js";
import { normalize } from "../../utils/companyValidation.js";

const page = (req) => Math.max(1, Number.parseInt(req.query.page, 10) || 1);
const LIMIT = 20;
const ioOf = (req) => req.app?.get?.("io");
const words = (value) => normalize(value || "").trim().split(/\s+/).filter((word) => word.length > 1).slice(0, 5);

export async function getCompanyStatistics(req, res) {
    try {
        if (!COMPANY_STAT_SECTIONS.includes(req.params.section)) return res.status(404).json({ success: false, message: "Unknown statistics tab." });
        const window = getRangeWindow(req.query.range);
        const data = await computeCompanySection(req.params.section, window);
        return res.status(200).json({ success: true, range: window.range, section: req.params.section, ...data });
    } catch (error) {
        console.error(`[CompanyAdmin] Statistics ${req.params.section} error:`, error);
        return res.status(500).json({ success: false, message: "Failed to load the statistics." });
    }
}

export async function listAdminCompanies(req, res) {
    try {
        const filter = {};
        if (["active", "hidden", "blocked"].includes(req.query.status)) filter.status = req.query.status;
        if (["none", "pending", "verified", "rejected"].includes(req.query.verification)) filter["verification.status"] = req.query.verification;
        const list = words(req.query.q);
        if (list.length) filter.$and = list.map((word) => ({ searchText: { $regex: escapeRegex(word) } }));
        const current = page(req);
        const [profiles, total, pending] = await Promise.all([
            CompanyProfile.find(filter).sort(filter["verification.status"] === "pending" ? { "verification.requestedAt": 1 } : { createdAt: -1 }).skip((current - 1) * LIMIT).limit(LIMIT).lean(),
            CompanyProfile.countDocuments(filter),
            CompanyProfile.countDocuments({ "verification.status": "pending" }),
        ]);
        const users = await User.find({ _id: { $in: profiles.map((profile) => profile.ownerId) } }).select("firstName lastName email phoneNumber accountStatus profileImage").lean();
        const userOf = new Map(users.map((user) => [String(user._id), user]));
        return res.status(200).json({
            success: true,
            pendingVerifications: pending,
            companies: profiles.map((profile) => {
                const user = userOf.get(String(profile.ownerId));
                return {
                    id: String(profile._id),
                    ownerId: String(profile.ownerId),
                    name: profile.name,
                    kind: profile.kind,
                    category: profile.category,
                    baseCity: profile.baseCity,
                    logo: profile.logo?.path || "",
                    status: profile.status,
                    services: (profile.services || []).length,
                    views: profile.views || 0,
                    contactClicks: profile.contactClicks || 0,
                    verification: {
                        status: profile.verification?.status || "none",
                        ice: profile.verification?.ice || "",
                        rc: profile.verification?.rc || "",
                        legalName: profile.verification?.legalName || "",
                        document: profile.verification?.document?.path || "",
                        note: profile.verification?.note || "",
                        requestedAt: profile.verification?.requestedAt || null,
                    },
                    owner: user ? { name: [user.firstName, user.lastName].filter(Boolean).join(" "), email: user.email || "", phone: user.phoneNumber || "", accountStatus: user.accountStatus || "active", profileImage: user.profileImage || "" } : null,
                    createdAt: profile.createdAt,
                };
            }),
            pagination: { page: current, limit: LIMIT, total, totalPages: Math.max(1, Math.ceil(total / LIMIT)) },
        });
    } catch (error) {
        console.error("[CompanyAdmin] Companies error:", error);
        return res.status(500).json({ success: false, message: "Failed to load the companies." });
    }
}

export async function setAdminCompanyStatus(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(404).json({ success: false, message: "Company not found." });
        const status = ["active", "hidden", "blocked"].includes(req.body?.status) ? req.body.status : null;
        if (!status) return res.status(400).json({ success: false, message: "Invalid status." });
        const profile = await CompanyProfile.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after" }).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Company not found." });
        return res.status(200).json({ success: true, status: profile.status });
    } catch (error) {
        console.error("[CompanyAdmin] Status error:", error);
        return res.status(500).json({ success: false, message: "Failed to update the company." });
    }
}

/** PATCH /admin/companies/:id/verification { status: verified | rejected, note } */
/** Tells the owner the team's decision on the "Verified business" badge. */
function notifyVerification({ io, company }) {
    const verified = company.verification?.status === "verified";
    Promise.resolve(
        createAndEmitNotification(io, {
            userId: company.ownerId,
            type: "company_verification",
            title: verified ? "Your business is verified" : "Verification not accepted",
            message: verified ? "The “Verified business” badge now shows on your page." : company.verification?.note || "Check your ICE and RC numbers and send them again.",
            link: "/services-companies/me",
            data: { companyId: String(company._id) },
        })
    ).catch(() => {});
}

export async function setAdminVerification(req, res) {
    try {
        if (!isId(req.params.id)) return res.status(404).json({ success: false, message: "Company not found." });
        const status = ["verified", "rejected", "none"].includes(req.body?.status) ? req.body.status : null;
        if (!status) return res.status(400).json({ success: false, message: "Invalid status." });
        const note = String(req.body?.note || "").trim().slice(0, 300);
        if (status === "rejected" && note.length < 3) return res.status(400).json({ success: false, message: "Say why, so the company can fix it." });
        const profile = await CompanyProfile.findByIdAndUpdate(
            req.params.id,
            { $set: { "verification.status": status, "verification.note": status === "rejected" ? note : "", "verification.checkedAt": new Date() } },
            { returnDocument: "after" }
        ).lean();
        if (!profile) return res.status(404).json({ success: false, message: "Company not found." });
        if (status !== "none") notifyVerification({ io: ioOf(req), company: profile });
        return res.status(200).json({ success: true, verification: profile.verification.status });
    } catch (error) {
        console.error("[CompanyAdmin] Verification error:", error);
        return res.status(500).json({ success: false, message: "Failed to update the verification." });
    }
}
