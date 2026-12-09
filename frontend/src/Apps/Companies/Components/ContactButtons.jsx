// src/Apps/Companies/Components/ContactButtons.jsx
// Call / WhatsApp / email / website and social media of a company (only the
// ones it shows). onContact(channel): told when one is clicked (the page
// counts them for the company).

import { useTranslation } from "react-i18next";
import { Button, Stack } from "@mui/material";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";

import SocialLinks from "./SocialLinks";

const waLink = (number) => `https://wa.me/${String(number).replace(/\D/g, "")}`;

export default function ContactButtons({ contact, size = "medium", fullWidth = false, onContact, direction, withSocials = true }) {
    const { t } = useTranslation();
    const hasSocials = withSocials && Object.values(contact?.socials || {}).some(Boolean);
    if (!contact?.phone && !contact?.whatsappNumber && !contact?.email && !contact?.website && !hasSocials) return null;
    return (
        <Stack spacing={1.25}>
        <Stack direction={direction || { xs: "column", sm: "row" }} spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {contact.phone && (
                <Button size={size} fullWidth={fullWidth} variant="contained" startIcon={<PhoneRoundedIcon />} component="a" href={`tel:${contact.phone}`} dir="ltr" onClick={() => onContact?.("call")}>
                    {contact.phone}
                </Button>
            )}
            {contact.whatsappNumber && (
                <Button size={size} fullWidth={fullWidth} variant="contained" startIcon={<WhatsAppIcon />} component="a" href={waLink(contact.whatsappNumber)} target="_blank" rel="noopener noreferrer" onClick={() => onContact?.("whatsapp")} sx={{ bgcolor: "#16A34A", "&:hover": { bgcolor: "#15803D" } }}>
                    WhatsApp
                </Button>
            )}
            {contact.email && (
                <Button size={size} fullWidth={fullWidth} variant="outlined" startIcon={<MailOutlineRoundedIcon />} component="a" href={`mailto:${contact.email}`} onClick={() => onContact?.("email")}>
                    {t("companyApp.contact.email", "Email")}
                </Button>
            )}
            {contact.website && (
                <Button size={size} fullWidth={fullWidth} variant="outlined" startIcon={<LanguageRoundedIcon />} component="a" href={contact.website} target="_blank" rel="noopener noreferrer nofollow" onClick={() => onContact?.("website")}>
                    {t("companyApp.contact.website", "Website")}
                </Button>
            )}
        </Stack>
        {hasSocials && <SocialLinks socials={contact.socials} size={size === "small" ? "small" : "medium"} onContact={onContact} />}
        </Stack>
    );
}
