// src/Apps/DailyWorker/Components/ContactButtons.jsx
// Call / WhatsApp buttons for a contact shared after an accepted request.
// onContact("phone" | "whatsapp"): optional, for the statistics.

import { Button, Stack } from "@mui/material";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";

const waLink = (number) => `https://wa.me/${String(number).replace(/\D/g, "")}`;

export default function ContactButtons({ contact, size = "medium", onContact }) {
    if (!contact?.phone && !contact?.whatsappNumber) return null;
    return (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {contact.phone && (
                <Button size={size} variant="contained" startIcon={<PhoneRoundedIcon />} component="a" href={`tel:${contact.phone}`} onClick={() => onContact?.("phone")}>
                    {contact.phone}
                </Button>
            )}
            {contact.whatsappNumber && (
                <Button
                    size={size}
                    variant="contained"
                    startIcon={<WhatsAppIcon />}
                    component="a"
                    href={waLink(contact.whatsappNumber)}
                    onClick={() => onContact?.("whatsapp")}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ bgcolor: "#16A34A", "&:hover": { bgcolor: "#15803D" } }}
                >
                    WhatsApp
                </Button>
            )}
        </Stack>
    );
}
