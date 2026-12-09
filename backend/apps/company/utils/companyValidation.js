// backend/apps/company/utils/companyValidation.js
// Reading and checking what the forms send (pure functions, tested):
// the company page and the verification. The shared helpers (links, hours,
// contacts) are in main/utils/businessPage.js.

import { cleanPoint } from "../../main/utils/places.js";
import { EMAIL, cleanHours, cleanList, cleanSocials, cleanUrl, int, number, phone, pick, readContactVisibility, text } from "../../main/utils/businessPage.js";
import { COMPANY_CATEGORIES, COMPANY_KINDS, LANGUAGES, LIMITS, PRICE_TYPES, SERVICE_AREAS, TEAM_SIZES } from "./companyOptions.js";

export { cleanHours, cleanUrl, moroccoClock, normalize, openNow, readContactVisibility, toMinutes, zoneOffsetMinutes } from "../../main/utils/businessPage.js";

/* --------------------------------------------------
   Company page
-------------------------------------------------- */

function readBranch(value = {}, index, errors) {
    const point = cleanPoint(value || {});
    const branch = {
        name: text(value.name, 60),
        city: text(value.city, 60),
        address: text(value.address, 160),
        lat: point?.lat ?? null,
        lng: point?.lng ?? null,
        phone: phone(value.phone),
        hours: cleanHours(value.hours),
        main: index === 0,
    };
    if (!branch.city) errors[`branches.${index}.city`] = "Choose the city.";
    return branch;
}

function readService(value = {}, index, errors) {
    const priceType = PRICE_TYPES.includes(value.priceType) ? value.priceType : "quote";
    const price = priceType === "quote" ? null : number(value.price);
    const service = {
        ...(value.id && /^[a-f\d]{24}$/i.test(String(value.id)) ? { _id: String(value.id) } : {}),
        title: text(value.title, 80),
        description: text(value.description, 500),
        priceType,
        price: price === null ? null : Math.round(price * 100) / 100,
    };
    if (service.title.length < 2) errors[`services.${index}.title`] = "Name this service.";
    if (priceType !== "quote" && (service.price === null || service.price < 0 || service.price > LIMITS.maxPrice)) errors[`services.${index}.price`] = "Enter the price, or choose “On request”.";
    return service;
}

export function buildCompanyProfile(body = {}) {
    const errors = {};
    const name = text(body.name, 80);
    const kind = COMPANY_KINDS.includes(body.kind) ? body.kind : "company";
    const category = COMPANY_CATEGORIES.includes(body.category) ? body.category : "";
    const description = text(body.description, LIMITS.descriptionMax);
    const serviceArea = SERVICE_AREAS.includes(body.serviceArea) ? body.serviceArea : "city";
    const foundedYear = int(body.foundedYear);
    const thisYear = new Date().getFullYear();
    const email = text(body.email, 254).toLowerCase();
    const branchesIn = (Array.isArray(body.branches) ? body.branches : []).slice(0, LIMITS.maxBranches);
    const servicesIn = Array.isArray(body.services) ? body.services : [];
    const socials = body.socials || {};

    if (name.length < 2) errors.name = "Write the name of your company.";
    if (!category) errors.category = "Choose what you do.";
    if (description.length < 30) errors.description = "Present your company in a few sentences (30 characters at least).";
    if (foundedYear !== null && (foundedYear < 1900 || foundedYear > thisYear)) errors.foundedYear = "Enter a valid year.";
    if (email && !EMAIL.test(email)) errors.email = "Write a valid email, or leave it empty.";
    if (!branchesIn.length) errors["branches.0.city"] = "Add your address (city at least).";
    if (servicesIn.length > LIMITS.maxServices) errors.services = `Up to ${LIMITS.maxServices} services.`;

    const branches = branchesIn.map((branch, index) => readBranch(branch, index, errors));
    const services = servicesIn.slice(0, LIMITS.maxServices).map((service, index) => readService(service, index, errors));

    return {
        data: {
            name,
            kind,
            category: category || "other",
            subServices: cleanList(body.subServices, LIMITS.maxSubServices, 50),
            tagline: text(body.tagline, 120),
            description,
            foundedYear,
            teamSize: TEAM_SIZES.includes(body.teamSize) ? body.teamSize : "",
            languages: pick(body.languages, LANGUAGES),
            serviceArea,
            serviceCities: serviceArea === "region" ? cleanList(body.serviceCities, LIMITS.maxCities) : [],
            website: cleanUrl(body.website),
            email: EMAIL.test(email) ? email : "",
            businessPhone: phone(body.businessPhone),
            socials: cleanSocials(socials),
            contactVisibility: readContactVisibility(body.contactVisibility),
            branches,
            baseCity: branches[0]?.city || "",
            services,
            keepImages: cleanList(body.keepImages, LIMITS.maxImages, 200),
        },
        errors,
    };
}

/** ICE: 15 digits; RC: the trade register number (and its city). Both optional, sent for the badge. */
export function buildVerification(body = {}) {
    const errors = {};
    const ice = String(body.ice || "").replace(/\D/g, "");
    const rc = text(body.rc, 40);
    if (ice.length !== 15) errors.ice = "The ICE has 15 digits.";
    if (rc.length < 2) errors.rc = "Write your RC number and its city (e.g. 12345 Agadir).";
    return { data: { ice, rc, legalName: text(body.legalName, 120) }, errors };
}
