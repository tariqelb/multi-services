// backend/apps/workers/utils/materialOptions.js
//
// Material market (tools and equipment of workers, new or used, for sale and/or rent).
// Categories carry their labels (en/fr/ar) and search keywords; the page reads
// them from GET /api/workers/materials/options.

export const OTHER_CATEGORY = "other";

export const MATERIAL_CATEGORIES = [
    { id: "powerTools", en: "Power tools", fr: "Outillage électrique", ar: "أدوات كهربائية", keywords: "perceuse perforateur meuleuse disqueuse visseuse scie drill grinder ponceuse ponçeuse makita bosch dewalt hilti" },
    { id: "handTools", en: "Hand tools", fr: "Outillage à main", ar: "أدوات يدوية", keywords: "marteau tournevis cle pince scie clé spanner hammer truelle" },
    { id: "scaffolding", en: "Scaffolding and ladders", fr: "Échafaudages et échelles", ar: "سقالات وسلالم", keywords: "echafaudage echelle escabeau tréteau scaffold ladder سقالة سلم" },
    { id: "concrete", en: "Concrete and masonry machines", fr: "Bétonnière et maçonnerie", ar: "خلاطات الخرسانة والبناء", keywords: "betonniere vibreur dameuse compacteur malaxeur mixer betonnière بيطونيير" },
    { id: "generators", en: "Generators and compressors", fr: "Groupes électrogènes et compresseurs", ar: "مولدات وضواغط", keywords: "groupe electrogene compresseur generator compressor مولد" },
    { id: "welding", en: "Welding", fr: "Soudure", ar: "اللحام", keywords: "poste a souder soudure chalumeau welder soudeuse مكينة اللحام" },
    { id: "plumbing", en: "Plumbing tools", fr: "Outillage de plomberie", ar: "أدوات الترصيص", keywords: "cintreuse filiere deboucheur pompe plomberie pipe" },
    { id: "electrical", en: "Electrical tools and testers", fr: "Outillage d'électricien", ar: "أدوات الكهربائي", keywords: "multimetre testeur cable electricite tester" },
    { id: "painting", en: "Painting and coating", fr: "Peinture et enduit", ar: "الصباغة والطلاء", keywords: "pistolet peinture airless rouleau compresseur peinture sprayer" },
    { id: "woodwork", en: "Woodworking machines", fr: "Menuiserie et machines à bois", ar: "آلات النجارة", keywords: "raboteuse toupie scie circulaire etabli menuiserie" },
    { id: "tiling", en: "Tiling and cutting", fr: "Carrelage et découpe", ar: "الزليج والقطع", keywords: "coupe carreau carrelage scie a eau zellige زليج" },
    { id: "measuring", en: "Measuring and lasers", fr: "Mesure et lasers", ar: "القياس والليزر", keywords: "laser niveau metre telemetre level" },
    { id: "cleaning", en: "Cleaning machines", fr: "Nettoyage", ar: "آلات التنظيف", keywords: "nettoyeur haute pression karcher aspirateur monobrosse" },
    { id: "garden", en: "Garden and outdoor", fr: "Jardin et extérieur", ar: "الحدائق", keywords: "tondeuse debroussailleuse tronconneuse taille haie" },
    { id: "safety", en: "Safety gear and workwear", fr: "Sécurité et tenue de travail", ar: "معدات السلامة", keywords: "casque gants chaussures harnais gilet helmet" },
    { id: "lifting", en: "Lifting and transport", fr: "Levage et manutention", ar: "الرفع والنقل", keywords: "palan treuil diable brouette transpalette monte charge" },
    { id: "buildingMaterials", en: "Building materials (leftovers)", fr: "Matériaux de construction (surplus)", ar: "مواد البناء (فائض)", keywords: "ciment carreaux zellige bois fer sable briques plaques placo" },
    { id: OTHER_CATEGORY, en: "Other", fr: "Autre", ar: "أخرى", keywords: "" },
];

export const CATEGORY_IDS = new Set(MATERIAL_CATEGORIES.map((category) => category.id));
export const categoryById = (id) => MATERIAL_CATEGORIES.find((category) => category.id === id) || null;

export const CONDITIONS = ["new", "likeNew", "good", "fair", "forParts"];
export const RENT_UNITS = ["hour", "day", "week", "month"];
export const PRICE_FOR = ["unit", "lot"];
export const DELIVERY_MODES = ["pickup", "free", "fee", "distance"];
export const REQUEST_KINDS = ["buy", "rent"];

// A listing: available -> reserved / sold / hidden, and back.
export const MATERIAL_STATUSES = ["available", "reserved", "sold", "hidden"];
export const MATERIAL_TRANSITIONS = {
    available: ["reserved", "sold", "hidden"],
    reserved: ["available", "sold", "hidden"],
    sold: ["available"],
    hidden: ["available"],
};
// Shown in the market.
export const PUBLIC_STATUSES = ["available", "reserved"];

export const REQUEST_STATUSES = ["pending", "accepted", "declined", "cancelled"];

export const TITLE_MAX = 80;
export const DESCRIPTION_MAX = 2000;
export const BRAND_MAX = 40;
export const CUSTOM_CATEGORY_MAX = 60;
export const NEIGHBORHOOD_MAX = 80;
export const ADDRESS_MAX = 200;
export const DELIVERY_NOTE_MAX = 120;
export const MESSAGE_MAX = 600;
export const MAX_PRICE = 10_000_000;
export const MAX_QUANTITY = 10_000;
export const MAX_DURATION = 365;
export const MAX_DAYS_AHEAD = 365;
export const MAX_PHOTOS = 8;

export const MAX_NEW_PER_DAY = 10;
export const MAX_LISTINGS = 50;
export const MAX_REQUESTS_PER_DAY = 20;

export const materialOptions = () => ({
    categories: MATERIAL_CATEGORIES.map(({ id, en, fr, ar }) => ({ id, labels: { en, fr, ar } })),
    conditions: CONDITIONS,
    rentUnits: RENT_UNITS,
    priceFor: PRICE_FOR,
    deliveryModes: DELIVERY_MODES,
    limits: { maxPhotos: MAX_PHOTOS, titleMax: TITLE_MAX, descriptionMax: DESCRIPTION_MAX, maxQuantity: MAX_QUANTITY, messageMax: MESSAGE_MAX, maxDuration: MAX_DURATION },
});

/* --------------------------------------------------
   Wanted ads: "I am looking for…" (buy or rent)
-------------------------------------------------- */

export const WANTED_KINDS = ["buy", "rent", "either"];
// open -> found / closed, and back to open (+30 days).
export const WANTED_STATUSES = ["open", "found", "closed"];
export const WANTED_TRANSITIONS = { open: ["found", "closed"], found: ["open"], closed: ["open"] };
export const OFFER_STATUSES = ["pending", "accepted", "declined", "cancelled"];
// What an offer's price is for.
export const OFFER_BUY_UNITS = ["total", "each"];
export const OFFER_UNITS = [...OFFER_BUY_UNITS, ...RENT_UNITS];

export const WANTED_OPEN_DAYS = 30;
export const WANTED_PHOTOS = 3;
export const MAX_WANTED_PER_DAY = 5;
export const MAX_WANTED_OPEN = 10;
export const MAX_OFFERS_PER_DAY = 30;
export const MAX_WANTED_NOTIFIED = 100;
export const WANTED_DESCRIPTION_MAX = 1000;
