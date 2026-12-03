// src/Apps/Transporter/Components/ContactButtons.jsx
// Call / WhatsApp buttons (shared between a client and his driver).

import { Button, Stack } from "@mui/material";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";

const waLink = (number) => `https://wa.me/${String(number).replace(/\D/g, "")}`;

export default function ContactButtons({ contact, size = "medium", fullWidth = false }) {
    if (!contact?.phone && !contact?.whatsappNumber) return null;
    return (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {contact.phone && (
                <Button size={size} fullWidth={fullWidth} variant="contained" startIcon={<PhoneRoundedIcon />} component="a" href={`tel:${contact.phone}`} dir="ltr">
                    {contact.phone}
                </Button>
            )}
            {contact.whatsappNumber && (
                <Button
                    size={size}
                    fullWidth={fullWidth}
                    variant="contained"
                    startIcon={<WhatsAppIcon />}
                    component="a"
                    href={waLink(contact.whatsappNumber)}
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
