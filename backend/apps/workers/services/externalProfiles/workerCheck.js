// backend/apps/workers/services/externalProfiles/workerCheck.js
//
// Is this page really the profile (or ad) of a worker / artisan offering a
// service?
//
// General websites (Maghrebna, Flink...) also publish hotels, cars, tours
// and products, and worker platforms publish job requests from clients
// ("je cherche un plombier"). The collector checks each page before
// saving it:
//
//   checkWorkerListing(profile) -> { ok, reason, workerScore, offTopicScore }
//       reason: "" | "no-title" | "off-topic" | "request" | "not-worker"
//   looksLikePropertyUrl(url) -> true for "/immobilier/...", "/voitures/...",
//                                "/hotels/..." (not a worker section)
//
// Pure functions (no database, no network).

import { guessTrade, normalizeText } from "./listingClassifier.js";

const words = (list) => list.map((word) => normalizeText(word));

// Worker words (French, English, Arabic, Darija).
const WORKER_WORDS = words([
    "artisan", "artisans", "maalem", "maallem", "m3allem", "m3alem", "mallam", "professionnel", "pro", "prestataire",
    "technicien", "ouvrier", "auto entrepreneur", "independant", "devis gratuit", "devis", "intervention", "depannage",
    "travaux", "service a domicile", "a domicile", "disponible", "ans d experience", "annees d experience", "experience",
    "reparation", "installation", "entretien", "renovation", "handyman", "worker", "craftsman", "technician",
    "معلم", "صنايعي", "حرفي", "حرفيين", "خدمات", "تقني", "اصلاح", "تركيب", "سنوات خبرة", "خبرة",
]);

// Real estate, vehicles, tourism, products: not a worker.
const OFF_TOPIC_WORDS = words([
    // real estate
    "appartement", "villa", "maison a vendre", "terrain a vendre", "immobilier", "a louer meuble", "location meublee",
    "chambre a louer", "studio a louer", "m2", "superficie", "titre foncier", "شقة للبيع", "شقة للكراء", "بقعة ارضية",
    // vehicles
    "voiture", "voitures d occasion", "kilometrage", "diesel", "essence", "boite automatique", "location voiture",
    "rent a car", "moto a vendre", "سيارة للبيع",
    // tourism
    "hotel", "riad", "excursion", "randonnee", "trekking", "quad", "dromadaire", "circuit", "sejour", "nuitee",
    "bivouac", "desert tour", "transfert aeroport",
    // products for sale
    "prix de vente", "a vendre", "neuf sous emballage", "livraison gratuite", "en stock", "taille s", "jackets",
    "للبيع",
]);

// "Je cherche un plombier", "Besoin d'un électricien", "مطلوب صباغ": a client's request.
const REQUEST_START = /^\s*(je cherche|on cherche|cherche|recherche|besoin d|besoin de|nous cherchons|looking for|need a|j ai besoin|كنقلب|بغيت|محتاج|مطلوب|ابحث عن|نبحث عن)/u;

// Address words of non-worker sections.
const OFF_TOPIC_URL_WORDS = words([
    "immobilier", "appartement", "appartements", "villa", "villas", "terrain", "terrains", "voiture", "voitures", "vehicule",
    "vehicules", "moto", "motos", "cars", "hotel", "hotels", "homes", "rental category", "riad", "riads", "excursion",
    "tours", "mode", "vetements", "electronique", "telephones", "عقار", "سيارات",
]);
const WORKER_URL_WORDS = words([
    "artisan", "artisans", "pro", "pros", "profile", "profil", "offre", "trouver mallam", "mallam", "service", "services",
    "prestataire", "providers", "worker", "workers", "techniciens",
]);

// Schema.org types that settle the question.
const WORKER_SCHEMA_TYPES = new Set([
    "person", "localbusiness", "professionalservice", "homeandconstructionbusiness", "plumber", "electrician", "housepainter",
    "roofingcontractor", "generalcontractor", "locksmith", "movingcompany", "hvacbusiness", "service", "emergencyservice",
    "automotivebusiness", "autorepair", "beautysalon", "hairsalon", "drycleaningorlaundry",
]);
const OFF_TOPIC_SCHEMA_TYPES = new Set([
    "apartment", "house", "singlefamilyresidence", "residence", "accommodation", "realestatelisting", "room", "car", "vehicle",
    "motorcycle", "hotel", "lodgingbusiness", "touristtrip", "event", "product",
]);

function count(text, patterns) {
    let found = 0;
    for (const pattern of patterns) if (text.includes(pattern)) found += 1;
    return found;
}

function pathWords(url) {
    try {
        const parsed = new URL(url);
        return normalizeText(decodeURIComponent(parsed.pathname + " " + parsed.search).replace(/[-_/]+/g, " "));
    } catch {
        return " ";
    }
}

/**
 * "/immobilier/...", "/voitures/...", "/rental-category/hotels/" without any
 * worker word. (Name kept from the vehicles module: the collector calls it.)
 */
export function looksLikePropertyUrl(url) {
    const path = pathWords(url);
    return count(path, OFF_TOPIC_URL_WORDS) > 0 && count(path, WORKER_URL_WORDS) === 0;
}

/** A title that only repeats the website name or a default title. */
export function isGenericTitle(listing = {}) {
    const title = normalizeText(listing.title).trim();
    if (!title || title.length < 4) return true;
    const generic = [
        "worker profile",
        "vehicle listing",
        listing.sourceName,
        listing.sourceDomain,
        String(listing.sourceDomain || "").replace(/^www\./, "").split(".")[0],
    ]
        .filter(Boolean)
        .map((value) => normalizeText(value).trim());
    return generic.includes(title);
}

/** A client's request ("je cherche un plombier"), not a worker. */
export function isRequest(listing = {}) {
    return REQUEST_START.test(normalizeText(listing.title).trim());
}

/**
 * Decide whether a page (as extracted, or as stored) is a worker profile.
 *
 * Worker signs: a trade of the list, worker words, a worker section in the
 * address, a schema.org Person / LocalBusiness / Plumber... type.
 * Off-topic signs: real estate, vehicles, tourism or product words, such a
 * section in the address, a schema.org Apartment / Car / Hotel type.
 */
export function checkWorkerListing(listing = {}) {
    const empty = { workerScore: 0, offTopicScore: 0 };

    if (isGenericTitle(listing)) return { ok: false, reason: "no-title", ...empty };
    if (isRequest(listing)) return { ok: false, reason: "request", ...empty };

    const schemaType = String(listing.schemaType || "").toLowerCase();
    const title = normalizeText(listing.title);
    const description = normalizeText(String(listing.description || "").slice(0, 1500));
    const path = pathWords(listing.sourceUrl);

    const trade = guessTrade({ title: listing.title, description: listing.description, sourceUrl: listing.sourceUrl });

    let workerScore = 0;
    if (WORKER_SCHEMA_TYPES.has(schemaType)) workerScore += 3;
    if (trade) {
        // Named in the title or the address: strong; only in the text: weaker.
        const strong = guessTrade({ title: listing.title, sourceUrl: listing.sourceUrl });
        workerScore += strong ? 4 : 2;
    }
    workerScore += Math.min(count(title, WORKER_WORDS), 2);
    workerScore += Math.min(count(description, WORKER_WORDS), 3);
    workerScore += count(path, WORKER_URL_WORDS) ? 1 : 0;

    let offTopicScore = 0;
    if (OFF_TOPIC_SCHEMA_TYPES.has(schemaType)) offTopicScore += 4;
    offTopicScore += Math.min(count(title, OFF_TOPIC_WORDS), 2) * 2;
    offTopicScore += Math.min(count(description, OFF_TOPIC_WORDS), 3);
    offTopicScore += count(path, OFF_TOPIC_URL_WORDS) ? 2 : 0;

    const scores = { workerScore, offTopicScore };

    if (offTopicScore >= 3 && offTopicScore >= workerScore) return { ok: false, reason: "off-topic", ...scores };
    // A trade must be named: "disponible, devis gratuit" alone is not enough.
    if (!trade || workerScore < 3) return { ok: false, reason: "not-worker", ...scores };
    return { ok: true, reason: "", ...scores };
}

/** Reasons shown to the administrators. */
export const REJECT_REASONS = {
    "no-title": "No real title on the page (only the website name).",
    "off-topic": "Not a worker (real estate, vehicle, tourism or product ad).",
    request: "A client's request, not a worker profile.",
    "not-worker": "No trade of the list found on the page.",
};
