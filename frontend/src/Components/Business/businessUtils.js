// src/Components/Business/businessUtils.js
// Shared by the business pages (Services & Companies, Snacks & Restaurants):
// week days, opening hours, social networks. Texts under "business.*".

// 0 = Sunday, shown from Monday.
export const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_LABELS = { 0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday" };
export const dayLabel = (t, value) => t(`business.days.${value}`, DAY_LABELS[value] || String(value));

/** Opening hours grouped per day: [{ day, ranges: ["09:00–13:00", ...] }] (Monday first). */
export function hoursByDay(hours = []) {
    return WEEK_DAYS.map((day) => ({ day, ranges: hours.filter((item) => item.day === day).map((item) => `${item.open}–${item.close}`) }));
}

// Same as the backend main/utils/businessPage.js SOCIAL_NETWORKS.
export const SOCIAL_NETWORKS = [
    { value: "facebook", label: "Facebook" },
    { value: "instagram", label: "Instagram" },
    { value: "tiktok", label: "TikTok" },
    { value: "linkedin", label: "LinkedIn" },
    { value: "youtube", label: "YouTube" },
    { value: "x", label: "X (Twitter)" },
];

/** At least one way to reach the business is shown. */
export const hasContact = (contact) => Boolean(contact && (contact.phone || contact.whatsappNumber || contact.email || contact.website || Object.values(contact.socials || {}).some(Boolean)));

/** Phone, WhatsApp, email as shown on the page (before the switches). */
export const contactValues = (value, account) => ({
    phone: String(value.businessPhone || "").trim() || account?.phone || "",
    whatsapp: account?.whatsappNumber || "",
    email: String(value.email || "").trim(),
});

export function isReachable(value, account) {
    const shown = contactValues(value, account);
    const visible = value.contactVisibility || {};
    return Boolean((visible.phone && shown.phone) || (visible.whatsapp && shown.whatsapp) || (visible.email && shown.email) || String(value.website || "").trim() || Object.values(value.socials || {}).some((url) => String(url || "").trim()));
}
