// src/Apps/Transporter/Components/TransporterAlerts.jsx
//
// Mounted once for the whole app (logged-in pages): whatever page is open,
// a transporter hears and sees a new request at once, and a client sees a
// new price or the progress of his transport.
//   - short message at the bottom with "See"
//   - ring tone + vibration (setting on this device)
//   - system notification when the tab is in the background (if allowed)

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Snackbar } from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";

import useTransporterLive from "../useTransporterLive";
import { playAlertSound, readAlertPrefs, showSystemNotification, vibrate } from "../transporterAlerts";

const EVENTS = {
    "request:new": { key: "newRequest", text: "New transport request: send your price", sound: true, urgent: true, severity: "warning", tone: "request" },
    "offer:accepted": { key: "offerAccepted", text: "Your price was accepted! Call the client.", sound: true, urgent: true, severity: "success" },
    "offer:declined": { key: "offerDeclined", text: "The client declined your price.", severity: "info" },
    "request:cancelled": { key: "requestCancelled", text: "A transport was cancelled.", sound: true, severity: "error" },
    "offer:new": { key: "newOffer", text: "New price for your transport request", sound: true, severity: "success", tone: "info" },
    "request:expired": { key: "requestExpired", text: "Your transport request closed: you can post it again.", severity: "info" },
    "chat:message": { key: "newMessage", text: "New message about a transport", sound: true, severity: "info", tone: "info" },
    // Return trips
    "booking:new": { key: "newBooking", text: "New booking on your return trip: accept or refuse", sound: true, urgent: true, severity: "warning", tone: "request" },
    "booking:accepted": { key: "bookingAccepted", text: "Your booking was accepted! Follow your transport.", sound: true, severity: "success", tone: "info" },
    "booking:refused": { key: "bookingRefused", text: "Your booking on a return trip was refused.", severity: "info" },
    "trip:new": { key: "tripMatch", text: "A truck with free space goes your way", sound: true, severity: "success", tone: "info" },
    "trip:cancelled": { key: "tripCancelled", text: "A trip you booked was cancelled.", sound: true, severity: "error" },
    "trip:changed": { key: "tripChanged", text: "A trip you booked changed its date.", severity: "info" },
};
const JOB_EVENTS = {
    onTheWay: { key: "onTheWay", text: "Your transporter is on the way", sound: true, severity: "info", tone: "info" },
    loading: { key: "loading", text: "Your things are being loaded", severity: "info" },
    onTheRoad: { key: "onTheRoad", text: "Your things are on the road", severity: "info" },
    delivered: { key: "delivered", text: "Delivered: rate your transporter", sound: true, severity: "success", tone: "info" },
};

export default function TransporterAlerts() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [alert, setAlert] = useState(null);

    useTransporterLive((payload) => {
        const event = payload.type === "job:status" ? JOB_EVENTS[payload.jobStatus] : EVENTS[payload.type];
        if (!event) return;
        const link = payload.requestId ? `/transporter/requests/${payload.requestId}` : payload.tripId ? `/transporter/trips/${payload.tripId}` : "/transporter";
        const message = t(`transporterApp.alerts.${event.key}`, event.text);
        // The browser keeps sound off until the first tap: say so.
        let muted = false;
        if (event.sound && readAlertPrefs().sound) {
            muted = !playAlertSound({ urgent: event.urgent, tone: event.tone });
            vibrate(event.urgent ? [300, 120, 300, 120, 300] : [200]);
        }
        if (document.hidden) showSystemNotification({ title: t("transporterApp.alerts.title", "MultiServices Transporter"), body: message, tag: link, onClick: () => navigate(link) });
        // Already on that page: it refreshes itself.
        if (location.pathname === link) return;
        setAlert({ message: muted ? `${message} ${t("alerts.tapForSound", "(Tap the screen once to hear the ring tones.)")}` : message, link, severity: event.severity, at: Date.now() });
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
                    icon={<LocalShippingRoundedIcon />}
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
                            {t("transporterApp.alerts.see", "See")}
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
