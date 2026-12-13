// src/Apps/Delivery/Components/CourierAlerts.jsx
//
// Mounted once for the whole app (logged-in pages): whatever page is open,
// a courier hears and sees a new request at once, and a client sees a
// new price or the progress of his delivery.
//   - short message at the bottom with "See"
//   - ring tone + vibration (setting on this device)
//   - system notification when the tab is in the background (if allowed)

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Snackbar } from "@mui/material";
import { DeliveryRiderSvgIcon } from "../../../Components/ui/icons/DeliveryRiderIcon";

import useCourierLive from "../useCourierLive";
import { playAlertSound, readAlertPrefs, showSystemNotification, vibrate } from "../courierAlerts";

const EVENTS = {
    "request:new": { key: "newRequest", text: "New delivery request: send your price", sound: true, urgent: true, severity: "warning", tone: "request" },
    "offer:accepted": { key: "offerAccepted", text: "Your price was accepted! Call the client.", sound: true, urgent: true, severity: "success" },
    "offer:declined": { key: "offerDeclined", text: "The client declined your price.", severity: "info" },
    "request:cancelled": { key: "requestCancelled", text: "A delivery was cancelled.", sound: true, severity: "error" },
    "offer:new": { key: "newOffer", text: "New price for your delivery request", sound: true, severity: "success", tone: "info" },
    "request:expired": { key: "requestExpired", text: "Your delivery request closed: you can post it again.", severity: "info" },
    "chat:message": { key: "newMessage", text: "New message about a delivery", sound: true, severity: "info", tone: "info" },
};
const JOB_EVENTS = {
    toPickup: { key: "toPickup", text: "Your delivery man is going to pick it up", sound: true, severity: "info", tone: "info" },
    pickedUp: { key: "pickedUp", text: "Picked up: your delivery is on its way", severity: "info" },
    onTheWay: { key: "onTheWay", text: "On the way: give the code to the recipient", severity: "info" },
    delivered: { key: "delivered", text: "Delivered: rate your delivery man", sound: true, severity: "success", tone: "info" },
};

export default function CourierAlerts() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [alert, setAlert] = useState(null);

    useCourierLive((payload) => {
        const event = payload.type === "job:status" ? JOB_EVENTS[payload.jobStatus] : EVENTS[payload.type];
        if (!event) return;
        const link = payload.requestId ? `/delivery-man/requests/${payload.requestId}` : "/delivery-man";
        const message = t(`deliveryApp.alerts.${event.key}`, event.text);
        // The browser keeps sound off until the first tap: say so.
        let muted = false;
        if (event.sound && readAlertPrefs().sound) {
            muted = !playAlertSound({ urgent: event.urgent, tone: event.tone });
            vibrate(event.urgent ? [300, 120, 300, 120, 300] : [200]);
        }
        if (document.hidden) showSystemNotification({ title: t("deliveryApp.alerts.title", "MultiServices Delivery man"), body: message, tag: link, onClick: () => navigate(link) });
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
                    icon={<DeliveryRiderSvgIcon />}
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
                            {t("deliveryApp.alerts.see", "See")}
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
