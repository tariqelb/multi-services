// src/Apps/Companies/Components/AppointmentListItem.jsx
// One appointment in a list: day and time, service, company or client, status.

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";

import CompanyLogo from "./CompanyLogo";
import { appointmentStatusLabel, appointmentTone, formatDate, langOf, timeOf } from "../companyFormat";

export default function AppointmentListItem({ appointment }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const start = new Date(appointment.start);
    return (
        <Paper variant="outlined" onClick={() => navigate(`/services-companies/appointments/${appointment.id}`)} sx={{ p: 1.5, borderRadius: "14px", cursor: "pointer", "&:hover": { boxShadow: 3 } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                <Box sx={{ width: 64, flexShrink: 0, textAlign: "center", borderRadius: "12px", bgcolor: "tint.F5F3FF", py: 0.75 }}>
                    <Typography sx={{ fontWeight: 900, color: "tintText.5B21B6", lineHeight: 1.1 }}>{new Intl.DateTimeFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short" }).format(start)}</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700 }} dir="ltr">{timeOf(start, lang)}</Typography>
                </Box>
                {appointment.company && <CompanyLogo company={appointment.company} size={40} />}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800 }} noWrap>{appointment.serviceTitle}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }} noWrap>
                        {appointment.company?.name || appointment.client?.name || ""} · {formatDate(appointment.start, lang)}
                    </Typography>
                </Box>
                <Chip size="small" sx={{ bgcolor: appointmentTone(appointment.status), color: "#fff", fontWeight: 700 }} label={appointmentStatusLabel(t, appointment.status)} />
            </Stack>
        </Paper>
    );
}
