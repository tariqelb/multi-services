// src/Apps/Driver/Components/DriverAlerts.jsx
//
// Mounted once for the whole app (logged-in pages): whatever page is open,
// a taxi driver hears and sees a new ride request at once, and a client sees
// a new price or his taxi arriving.
//   - short message at the bottom with "See"
//   - sound + vibration (setting on this device)
//   - system notification when the tab is in the background (if allowed)

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Snackbar } from "@mui/material";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import Inventory2RoundedIcon from "@mui/icons-material/Inventory2Rounded";

import useDriverLive from "../useDriverLive";
import { playAlertSound, readAlertPrefs, showSystemNotification, vibrate } from "../driverAlerts";

// Events worth an alert: text, sound, how urgent.
const EVENTS = {
    "request:new": { key: "newRequest", text: "New taxi request: send your price", sound: true, urgent: true, severity: "warning" },
    // A client sends a parcel (own ring tone, can be turned off in the alert settings).
    "parcel:new": { key: "newParcel", text: "New parcel to carry: send your price", sound: true, urgent: true, severity: "warning", tone: "parcel" },
    "booking:new": { key: "newBooking", text: "New ride booked for later: send your price", sound: true, severity: "warning" },
    "offer:accepted": { key: "offerAccepted", text: "Your price was accepted! Go to the client.", sound: true, urgent: true, severity: "success" },
    "offer:declined": { key: "offerDeclined", text: "The client declined your price.", severity: "info" },
    "request:closed": { key: "requestClosed", text: "The client chose another driver.", severity: "info" },
    "request:cancelled": { key: "requestCancelled", text: "A ride was cancelled.", sound: true, severity: "error" },
    "offer:new": { key: "newOffer", text: "New price for your taxi request", sound: true, severity: "success" },
    "request:expired": { key: "requestExpired", text: "No taxi accepted in time: you can ask again.", severity: "info" },
    "trip:joined": { key: "tripJoined", text: "A traveller joined your shared trip", sound: true, severity: "success" },
    "trip:left": { key: "tripLeft", text: "A traveller left your shared trip", severity: "info" },
    "trip:update": { key: "tripUpdate", text: "One of your shared trips changed", severity: "info" },
    // Live position of the chosen driver: less than 500 m from the pickup (once per ride).
    "ride:near": { key: "driverNear", text: "Your taxi is less than 500 m away: get ready!", sound: true, urgent: true, severity: "success", always: true },
};
const STATUS_EVENTS = {
    onTheWay: { key: "onTheWay", text: "Your taxi is on the way", sound: true, severity: "info" },
    arrived: { key: "arrived", text: "Your taxi is here!", sound: true, urgent: true, severity: "success" },
    completed: { key: "completed", text: "Ride finished: rate your driver", severity: "success" },
};

export default function DriverAlerts() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const [alert, setAlert] = useState(null);

    useDriverLive((payload) => {
        // My own action (sent back to refresh my other pages): no alert.
        if (payload.self) return;
        const type = payload.type === "request:new" && payload.service === "parcel" ? "parcel:new" : payload.type === "request:new" && payload.when === "scheduled" ? "booking:new" : payload.type;
        const event = payload.type === "ride:status" ? STATUS_EVENTS[payload.rideStatus] : EVENTS[type];
        if (!event) return;

        const link = payload.requestId ? `/driver/rides/${payload.requestId}` : payload.tripId ? `/driver/trips/${payload.tripId}` : "/driver";
        const message = t(`driverApp.alerts.${event.key}`, event.text);
        const prefs = readAlertPrefs();
        const soundOn = event.tone === "parcel" ? prefs.sound && prefs.parcelSound !== false : prefs.sound;
        // The browser keeps sound off until the first tap: say so once.
        let muted = false;
        if (event.sound && soundOn) {
            muted = !playAlertSound({ urgent: event.urgent, tone: event.tone });
            vibrate(event.urgent ? [300, 120, 300, 120, 300] : [200]);
        }
        if (document.hidden) showSystemNotification({ title: t("driverApp.alerts.title", "MultiServices Taxi"), body: message, tag: link, onClick: () => navigate(link) });
        // Already on that page: it refreshes itself, no message needed (except "your taxi is close").
        if (location.pathname === link && !event.always) return;
        setAlert({ message: muted ? `${message} ${t("alerts.tapForSound", "(Tap the screen once to hear the ring tones.)")}` : message, link, severity: event.severity, parcel: event.tone === "parcel", at: Date.now() });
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
                    icon={alert.parcel ? <Inventory2RoundedIcon /> : <LocalTaxiRoundedIcon />}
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
                            {t("driverApp.alerts.see", "See")}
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
