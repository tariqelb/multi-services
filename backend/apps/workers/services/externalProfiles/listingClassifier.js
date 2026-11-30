// backend/apps/workers/services/externalProfiles/listingClassifier.js
//
// Worker websites rarely publish structured data, so the collector often
// gets only a title, a description and a URL. This module reads them
// (French, English, Arabic, Darija) and guesses what the search needs:
//
//   classifyListing(profile) -> {
//       trade      id of the trade list ("plumber", "electrician"...) or ""
//       tradeText  the words that named it ("Plombier", "كهربائي") or ""
//       city       English name of the city list or ""
//       price      number or null
//       priceUnit  "hour" | "day" | "job" | ""
//   }
//
// Values already set on the profile are kept: only empty ones are guessed.
// Pure functions (no database, no network).

import { CITY_ALIASES, MOROCCAN_CITIES } from "./moroccanCities.js";
import { OTHER_TRADE, TRADE_IDS, WORKER_TRADES } from "../../data/workerTrades.js";

/** Lower case, no accents, punctuation -> spaces, padded for " word " tests. */
export function normalizeText(value) {
    const text = String(value || "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[ً-ٰٟ]/g, "") // Arabic diacritics
        .replace(/[أإآ]/g, "ا")
        .replace(/ـ/g, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
    return ` ${text} `;
}

// Other words for the trades of the list (website sections, plurals, Darija in Latin letters).
const TRADE_ALIASES = {
    mason: ["macon", "macons", "maconnerie", "gros oeuvre", "construction batiment", "bennay", "bnay", "معلم البني", "البناء"],
    tiler: ["carreleur", "carrelage", "zelij", "zellij", "zellige", "zelige", "زلايجي", "زليج"],
    waterproofing: ["etancheite", "etancheur", "isolation toiture", "تزفيت", "عزل"],
    labourer: ["manoeuvre", "aide macon", "ouvrier", "journalier", "terrassier", "طالب معاشو", "عامل", "حمال البني"],
    painter: ["peintre", "peintres", "peinture", "peinture batiment", "sbagh", "صباغ", "صباغة"],
    plasterer: ["platrier", "platre", "staff", "faux plafond", "placoplatre", "gypse", "جباص", "جبس", "ديكور الجبس"],
    tadelakt: ["tadelakt", "tadellakt", "تادلاكت"],
    electrician: ["electricien", "electriciens", "electricite", "electricity", "trisiti", "tricien", "كهربائي", "تريسيان", "الكهرباء"],
    plumber: ["plombier", "plombiers", "plomberie", "plumbing", "rassas", "بلومبي", "رصاص", "ترصيص"],
    hvac: ["climatisation", "climatisation froid", "climaticien", "frigoriste", "froid", "climatiseur", "تبريد", "مكيف", "كليماتيزور"],
    solar: ["solaire", "panneaux solaires", "photovoltaique", "chauffe eau solaire", "طاقة شمسية", "الواح شمسية"],
    satellite: ["parabole", "paraboliste", "antenne", "demo", "بارابول", "دمو"],
    security: ["camera", "cameras", "videosurveillance", "alarme", "interphone", "كاميرات المراقبة"],
    carpenter: ["menuisier", "menuisiers", "menuiserie", "menuiserie bois", "ebeniste", "najjar", "نجار", "نجارة"],
    aluminium: ["aluminium", "alu", "menuiserie aluminium", "aluminier", "ألومنيوم", "الومنيوم"],
    welder: ["soudeur", "soudure", "ferronnier", "ferronnerie", "forgeron", "haddad", "حداد", "لحام"],
    glazier: ["vitrier", "vitrerie", "miroitier", "زجاج"],
    upholsterer: ["tapissier", "tapisserie", "salon marocain", "دراز", "طرزاز", "تنجيد"],
    cleaning: ["menage", "femme de menage", "nettoyage", "aide menagere", "khadima", "خدامة", "تنظيف"],
    cook: ["cuisinier", "cuisiniere", "chef cuisinier", "traiteur", "طباخ", "طباخة"],
    homeCare: ["garde malade", "aide soignant", "aide a domicile", "personne agee", "مرافقة المسنين", "ممرضة منزلية"],
    childcare: ["nounou", "baby sitter", "babysitter", "garde d enfants", "مربية"],
    pestControl: ["desinsectisation", "deratisation", "anti cafard", "punaises", "مبيدات", "رش المبيدات"],
    gardener: ["jardinier", "jardinage", "paysagiste", "espaces verts", "جنان", "بستاني"],
    farmWorker: ["ouvrier agricole", "agricole", "ferme", "فلاح", "عامل فلاحي"],
    pool: ["piscine", "pisciniste", "مسبح"],
    wellDigger: ["puits", "forage", "puisatier", "بئر", "حفر الابار"],
    handyman: ["bricoleur", "bricolage", "homme a tout faire", "petits travaux", "multi services", "بريكولاج"],
    appliances: ["electromenager", "machine a laver", "refrigerateur", "frigo", "reparation lave linge", "اصلاح الثلاجات"],
    mechanic: ["mecanicien", "mecanique", "garage auto", "mikanik", "ميكانيكي"],
    devices: ["reparation telephone", "reparateur", "informatique", "ordinateur", "تصليح الهواتف"],
    locksmith: ["serrurier", "serrurerie", "serrure", "قفال"],
    mover: ["demenagement", "demenageur", "transport meubles", "manutention", "triporteur", "نقل الاثاث"],
    tailor: ["couturier", "couturiere", "couture", "tailleur", "khayat", "خياط", "خياطة"],
    beauty: ["coiffeur", "coiffeuse", "coiffure", "esthetique", "maquilleuse", "hammam", "حلاق", "حلاقة", "تجميل"],
    events: ["negafa", "traiteur mariage", "dj", "photographe", "decoration fete", "نكافة", "ممون الحفلات"],
};

/** Words of a label: "رصّاص (بلومبي)" -> ["رصّاص", "بلومبي"]. */
const labelWords = (label) =>
    String(label || "")
        .split(/[()\/,]| et | and /)
        .map((part) => part.trim())
        .filter((part) => part.length >= 3);

// [normalized words, trade id], longest first ("menuiserie aluminium" before "menuiserie").
export const TRADE_PATTERNS = (() => {
    const entries = [];
    for (const trade of WORKER_TRADES) {
        const names = [...labelWords(trade.en), ...labelWords(trade.fr), ...labelWords(trade.ar), ...(trade.keywords || []), ...(TRADE_ALIASES[trade.id] || [])];
        for (const name of names) {
            const normalized = normalizeText(name);
            // Very short words ("alu", "dj") must be whole words; others too (padded).
            if (normalized.trim().length >= 2) entries.push([normalized, trade.id]);
        }
    }
    const seen = new Set();
    return entries
        .filter(([name, id]) => {
            const key = `${name}|${id}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        })
        .sort((a, b) => b[0].length - a[0].length);
})();

// City names that are also ordinary words: only trusted in the city field or in Arabic.
const AMBIGUOUS_CITY_WORDS = new Set(["sale"]);

// [normalized name, English name], longest names first.
const CITY_PATTERNS = (() => {
    const entries = [];
    for (const [en, ar] of MOROCCAN_CITIES) {
        entries.push([normalizeText(en), en]);
        if (ar) entries.push([normalizeText(ar), en]);
        const short = en.replace(/\s*\(.*\)\s*/, "");
        if (short !== en) entries.push([normalizeText(short), en]);
    }
    for (const [alias, en] of Object.entries(CITY_ALIASES)) entries.push([normalizeText(alias), en]);
    return entries.filter(([name]) => name.trim().length >= 3).sort((a, b) => b[0].length - a[0].length);
})();

/** URL path as words. */
function urlWords(sourceUrl) {
    try {
        return normalizeText(decodeURIComponent(new URL(sourceUrl).pathname).replace(/[-_/]+/g, " "));
    } catch {
        return " ";
    }
}

/** Texts from the most to the least reliable. */
function textsOf(listing) {
    return [normalizeText(listing.title), urlWords(listing.sourceUrl), normalizeText(String(listing.description || "").slice(0, 1200))];
}

/** First trade named by the title, then the address, then the text. */
export function guessTrade(listing) {
    for (const text of textsOf(listing)) {
        let best = null;
        for (const [name, id] of TRADE_PATTERNS) {
            const index = text.indexOf(name);
            // Earliest mention wins; at the same place, the longest name (list is sorted).
            if (index !== -1 && (!best || index < best.index)) best = { id, index, name: name.trim() };
        }
        if (best) return { trade: best.id, tradeText: best.name };
    }
    return null;
}

/** Every trade the profile names (a worker can do several). */
export function tradesMentioned(listing) {
    const found = new Set();
    for (const text of textsOf(listing)) {
        for (const [name, id] of TRADE_PATTERNS) if (text.includes(name)) found.add(id);
    }
    return [...found];
}

/** English city name of a free text ("Marrakech", "مراكش") or "". */
export function matchCityName(value, { strict = false } = {}) {
    const text = normalizeText(value);
    if (!text.trim()) return "";
    for (const [name, en] of CITY_PATTERNS) {
        if (strict ? text === name : text.includes(name)) return en;
    }
    return "";
}

/** Does the profile name this city (English name of the list) anywhere? */
export function mentionsCity(listing, city) {
    if (!city) return false;
    const names = CITY_PATTERNS.filter(([name, en]) => en === city && !AMBIGUOUS_CITY_WORDS.has(name.trim())).map(([name]) => name);
    const texts = [normalizeText(listing.title), urlWords(listing.sourceUrl), normalizeText(listing.description), normalizeText(listing.city), normalizeText(listing.neighborhood)];
    if (texts.some((text) => names.some((name) => text.includes(name)))) return true;
    return city === "Sale" && /(^|[^\p{L}])sal(?:é|é)(?=[^\p{L}]|$)/iu.test(`${listing.title || ""} ${listing.description || ""}`);
}

export function guessCity(listing) {
    const fromField = matchCityName(listing.city) || matchCityName(listing.neighborhood);
    if (fromField) return fromField;

    const SALE_CITY = /(^|[^\p{L}])sal(?:é|é)(?=[^\p{L}]|$)/iu;
    for (const text of textsOf(listing)) {
        let best = null;
        for (const [name, en] of CITY_PATTERNS) {
            if (AMBIGUOUS_CITY_WORDS.has(name.trim())) continue;
            const index = text.indexOf(name);
            if (index !== -1 && (!best || index < best.index)) best = { en, index };
        }
        if (best) return best.en;
    }
    if (SALE_CITY.test(`${listing.title || ""} ${String(listing.description || "").slice(0, 600)}`)) return "Sale";
    return "";
}

/** "200 DH / jour", "150 dhs l'heure", "80 درهم" -> { price, priceUnit }. */
export function guessPrice(listing) {
    const pattern = /(\d{1,3}(?:[\s.  ]\d{3})+|\d{2,7})(?:[.,]\d{1,2})?\s*(?:dh|dhs|mad|dirhams?|درهم|د\.م)([^.\n]{0,20})/giu;
    for (const value of [listing.title, String(listing.description || "").slice(0, 1500)]) {
        const match = pattern.exec(String(value || ""));
        pattern.lastIndex = 0;
        if (!match) continue;
        const number = Number(match[1].replace(/[\s.  ]/g, ""));
        if (!Number.isFinite(number) || number < 10 || number > 1e6) continue;
        const after = normalizeText(match[2]);
        const priceUnit = / (heure|h|hour|ساعة|الساعة) /.test(after)
            ? "hour"
            : / (jour|journee|day|يوم|اليوم|نهار) /.test(after)
              ? "day"
              : "";
        return { price: number, priceUnit };
    }
    return null;
}

/** "4,8 (25 avis)", "★ 4.5" -> { rating, reviewCount } (only with a visible 0-5 value). */
export function guessRating(listing) {
    const text = `${listing.title || ""} ${String(listing.description || "").slice(0, 1500)}`;
    const match = text.match(/(?:★|⭐|note\s*:?\s*)?\b([0-5](?:[.,]\d)?)\s*(?:\/\s*5|★|⭐|étoiles?|stars?)\s*(?:\(?\s*(\d{1,5})\s*(?:avis|reviews?|تقييم|تقييمات)\)?)?/iu);
    if (!match) return null;
    const rating = Number(match[1].replace(",", "."));
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) return null;
    return { rating, reviewCount: match[2] ? Number(match[2]) : null };
}

const hasNumber = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));

/**
 * Fill the missing search fields of a profile.
 * Returns the guessed values; the profile itself is not changed.
 */
export function classifyListing(listing = {}) {
    const trade = TRADE_IDS.has(listing.trade) ? { trade: listing.trade, tradeText: listing.tradeText || "" } : guessTrade(listing);
    const price = hasNumber(listing.price) ? { price: Number(listing.price), priceUnit: listing.priceUnit || "" } : guessPrice(listing);
    const rating = hasNumber(listing.rating) ? { rating: Number(listing.rating), reviewCount: hasNumber(listing.reviewCount) ? Number(listing.reviewCount) : null } : guessRating(listing);
    return {
        trade: trade?.trade || "",
        tradeText: trade?.tradeText || "",
        city: guessCity(listing) || String(listing.city || ""),
        price: price?.price ?? null,
        priceUnit: price?.priceUnit || "",
        rating: rating?.rating ?? null,
        reviewCount: rating?.reviewCount ?? null,
    };
}

export { OTHER_TRADE };
