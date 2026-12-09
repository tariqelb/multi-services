// src/Apps/Companies/Components/CompanyAlerts.jsx
//
// Mounted once for the whole app (logged-in pages): whatever page is open, a
// company hears and sees a new quote request or appointment at once, and a
// client sees a new quote or an answer to his appointment.
//   - short message at the bottom with "See"
//   - ring tone + vibration (setting on this device)
//   - system notification when the tab is in the background (if allowed)

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Snackbar } from "@mui/material";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";

import useCompanyLive from "../useCompanyLive";
import { playAlertSound, readAlertPrefs, showSystemNotification, vibrate } from "../companyAlerts";

const EVENTS = {
    "quote:new": { key: "newRequest", text: "New quote request: send your quote", sound: true, urgent: true, severity: "warning", tone: "request" },
    "offer:accepted": { key: "quoteAccepted", text: "Your quote was accepted! Call the client.", sound: true, urgent: true, severity: "success" },
    "offer:declined": { key: "quoteDeclined", text: "The client declined your quote.", severity: "info" },
    "offer:new": { key: "newQuote", text: "New quote for your request", sound: true, severity: "success", tone: "info" },
    "quote:cancelled": { key: "cancelled", text: "A quote request was cancelled.", severity: "error" },
    "quote:expired": { key: "expired", text: "Your quote request closed: you can post it again.", severity: "info" },
    "quote:done": { key: "done", text: "The work is marked as done: leave a review.", severity: "success" },
    "chat:message": { key: "newMessage", text: "New message about a quote request", sound: true, severity: "info", tone: "info" },
};
const APPOINTMENT_EVENTS = {
    pending: { key: "appointmentNew", text: "New appointment request", sound: true, urgent: true, severity: "warning", tone: "request" },
    confirmed: { key: "appointmentConfirmed", text: "Your appointment is confirmed", sound: true, severity: "success", tone: "info" },
    declined: { key: "appointmentDeclined", text: "Your appointment was declined: choose another time", severity: "info" },
    cancelled: { key: "appointmentCancelled", text: "An appointment was cancelled", severity: "error" },
};

export default function CompanyAlerts() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [alert, setAlert] = useState(null);

    useCompanyLive((payload) => {
        const event = payload.type === "appointment:update" ? APPOINTMENT_EVENTS[payload.status] : EVENTS[payload.type];
        if (!event) return;
        const link = payload.appointmentId ? `/services-companies/appointments/${payload.appointmentId}` : payload.requestId ? `/services-companies/quotes/${payload.requestId}` : "/services-companies";
        const message = t(`companyApp.alerts.${event.key}`, event.text);
        if (event.sound && readAlertPrefs().sound) {
            playAlertSound({ urgent: event.urgent, tone: event.tone });
            vibrate(event.urgent ? [300, 120, 300] : [200]);
        }
        if (document.hidden) showSystemNotification({ title: t("companyApp.alerts.title", "MultiServices Companies"), body: message, tag: link, onClick: () => navigate(link) });
        if (location.pathname === link) return;
        setAlert({ message, link, severity: event.severity, at: Date.now() });
    });

    return (
        <Snackbar
            key={alert?.at}
            open={Boolean(alert)}
            autoHideDuration={alert?.severity === "warning" ? 15000 : 7000}
            onClose={(_, reason) => reason !== "clickaway" && setAlert(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        >
            {alert ? (
                <Alert
                    severity={alert.severity}
                    variant="filled"
                    icon={<BusinessCenterRoundedIcon />}
                    onClose={() => setAlert(null)}
                    action={
                        <Button
                            color="inherit"
                            size="small"
                            sx={{ fontWeight: 800 }}
                            onClick={() => {
                                navigate(alert.link);
                                setAlert(null);
                            }}
                        >
                            {t("companyApp.alerts.see", "See")}
                        </Button>
                    }
                    sx={{ alignItems: "center", boxShadow: 6 }}
                >
                    {alert.message}
                </Alert>
            ) : (
                <span />
            )}
        </Snackbar>
    );
}
