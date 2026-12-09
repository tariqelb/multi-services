// backend/apps/company/routes/index.js
//
// Services & Companies. Mounted at /api/company.
//   GET    /options                            choices of the forms
//   /me ...                                    my company page, logo, cover, visibility, verification, counters
//   GET    /companies | /companies/map | /companies/:id   directory, map, public page
//   POST   /companies/:id/contact              counts a contact click
//   /saved ...                                 saved companies
//   /portfolio ...                             work of the company (articles, photos, videos)
//   /admin ...                                 statistics, companies, verification, portfolio

import { Router } from "express";

import authMiddleware from "../../main/middleware/authMiddleware.js";
import optionalAuthMiddleware from "../../main/middleware/optionalAuthMiddleware.js";
import adminAccess from "../../main/middleware/adminAccessMiddleware.js";
import { createRateLimiter, searchLimiter } from "../../main/middleware/rateLimit.js";
import { LIMITS } from "../utils/companyOptions.js";
import {
    brandImage,
    countContact,
    deleteMyCompany,
    galleryImages,
    getCompany,
    getCompanyOptions,
    getMyCompany,
    getMySummary,
    listCompanies,
    listCompanyMap,
    listSavedIds,
    requestVerification,
    saveMyCompany,
    setBrandImage,
    setMyVisibility,
    setSaved,
    verificationImage,
} from "../controllers/companyController.js";
import { getCompanyStatistics, listAdminCompanies, setAdminCompanyStatus, setAdminVerification } from "../controllers/admin/companyAdminController.js";
import { portfolio, portfolioImages } from "../controllers/portfolio/portfolioController.js";

const router = Router();

const contactLimiter = createRateLimiter({ name: "company-contact", windowMs: 60 * 1000, max: 30, message: "Too many requests." });

/** Multer errors as a 400 with a clear message. */
const withUpload = (upload, tooMany) => (req, res, next) =>
    upload.middleware(req, res, (error) =>
        error
            ? res.status(400).json({
                  success: false,
                  message: error.code === "LIMIT_FILE_SIZE" ? "Each image can be up to 5 MB." : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE" ? tooMany : error.message,
                  errors: { images: error.message },
              })
            : next()
    );

router.get("/health", (req, res) => res.status(200).json({ success: true, service: "company" }));
router.get("/options", getCompanyOptions);

// My company page.
router.get("/me", authMiddleware, getMyCompany);
router.put("/me", authMiddleware, withUpload(galleryImages, `Add up to ${LIMITS.maxImages} photos.`), saveMyCompany);
router.delete("/me", authMiddleware, deleteMyCompany);
router.put("/me/logo", authMiddleware, withUpload(brandImage, "One image."), setBrandImage("logo"));
router.put("/me/cover", authMiddleware, withUpload(brandImage, "One image."), setBrandImage("cover"));
router.patch("/me/visibility", authMiddleware, setMyVisibility);
router.post("/me/verification", authMiddleware, withUpload(verificationImage, "One image."), requestVerification);
router.get("/me/summary", authMiddleware, getMySummary);

// Directory, map, public page.
router.get("/companies", searchLimiter, optionalAuthMiddleware, listCompanies);
router.get("/companies/map", searchLimiter, optionalAuthMiddleware, listCompanyMap);
router.get("/companies/:id", optionalAuthMiddleware, getCompany);
router.post("/companies/:id/contact", contactLimiter, optionalAuthMiddleware, countContact);

// Saved companies.
router.get("/saved/ids", authMiddleware, listSavedIds);
router.put("/saved/:companyId", authMiddleware, setSaved);
router.delete("/saved/:companyId", authMiddleware, setSaved);

// Portfolio: projects with photos and YouTube videos (same rules as the other services).
const withPortfolioImages = withUpload(portfolioImages, "Too many photos.");
router.get("/portfolio/mine", authMiddleware, portfolio.getMine);
router.get("/portfolio/user/:userId", portfolio.getUserPortfolio);
router.post("/portfolio", authMiddleware, withPortfolioImages, portfolio.create);
router.put("/portfolio/:id", authMiddleware, withPortfolioImages, portfolio.update);
router.delete("/portfolio/:id", authMiddleware, portfolio.remove);

// Admin.
const statistics = [authMiddleware, adminAccess("companyStatistics")];
const moderation = [authMiddleware, adminAccess("companyModeration")];
router.get("/admin/statistics/:section", ...statistics, getCompanyStatistics);
router.get("/admin/companies", ...moderation, listAdminCompanies);
router.patch("/admin/companies/:id", ...moderation, setAdminCompanyStatus);
router.patch("/admin/companies/:id/verification", ...moderation, setAdminVerification);
router.get("/admin/portfolio", ...moderation, portfolio.adminList);
router.delete("/admin/portfolio/:id", ...moderation, portfolio.adminDelete);

export default router;
