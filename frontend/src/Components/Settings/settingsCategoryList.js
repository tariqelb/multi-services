// Settings page categories (data + which tab a link opens). Components are in SettingsCategories.jsx.
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";

export const SETTINGS_CATEGORIES = [
    { id: "account", icon: PersonOutlineRoundedIcon, label: "Account & security", description: "Your profile, verified contacts, password and account deletion." },
    { id: "notifications", icon: NotificationsNoneRoundedIcon, label: "Notifications", description: "How MultiServices tells you about new things: on your phone and by email." },
    { id: "services", icon: WorkOutlineRoundedIcon, label: "My services", description: "Alerts of the services you offer: taxi, transporter, delivery man, and requests for owners, agencies and dealers." },
    { id: "public", icon: PublicRoundedIcon, label: "Public profile", description: "What visitors see on your public profiles." },
    { id: "appearance", icon: PaletteOutlinedIcon, label: "Appearance", description: "Light or dark colors." },
];

// Anchors used by other pages before the tabs existed.
const ANCHOR_CATEGORY = {
    "transporter-alerts": "services",
    "trip-alerts": "services",
    "courier-alerts": "services",
    "taxi-alerts": "services",
    "taxi-pricing": "services",
    "delivery-pricing": "services",
    "receive-requests": "services",
    "public-profile": "public",
    "social-links": "public",
    notifications: "notifications",
};

export function categoryFromLocation(location) {
    const tab = new URLSearchParams(location.search).get("tab");
    if (SETTINGS_CATEGORIES.some((category) => category.id === tab)) return tab;
    return ANCHOR_CATEGORY[(location.hash || "").slice(1)] || "account";
}
