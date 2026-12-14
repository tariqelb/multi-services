// Android app: says whether the position is shared with the phone locked,
// or why not (location refused), with a button to the app's settings.
// Shows nothing on the website.
import { useEffect, useState } from "react";
import { Alert, Button } from "@mui/material";
import { useTranslation } from "react-i18next";

import { isNativeApp } from "./platform";
import { getLocationStatus, onLocationStatus, openLocationSettings } from "./backgroundLocation";

export default function BackgroundLocationNotice({ sx }) {
    const { t } = useTranslation();
    const [state, setState] = useState(getLocationStatus);
    useEffect(() => onLocationStatus(setState), []);

    if (!isNativeApp() || !state.jobs.length) return null;

    if (state.status === "denied" || state.status === "error") {
        return (
            <Alert
                severity="warning"
                sx={{ mt: 1.5, ...sx }}
                action={<Button color="inherit" size="small" onClick={openLocationSettings}>{t("backgroundLocation.openSettings", "Settings")}</Button>}
            >
                {t("backgroundLocation.denied", "Location is refused for MultiServices: clients near you cannot find you. Allow it in Settings → Location → Allow while using the app.")}
            </Alert>
        );
    }

    return (
        <Alert severity={state.status === "on" ? "success" : "info"} sx={{ mt: 1.5, ...sx }}>
            {state.status === "on"
                ? t("backgroundLocation.on", "Your position is shared even with the phone locked. You can leave the app: the notification \"MultiServices\" shows it is on.")
                : t("backgroundLocation.starting", "Finding your position…")}
            {" "}
            {t("backgroundLocation.battery", "Tip: in the phone's battery settings, set MultiServices to \"No restrictions\" so it is never stopped.")}
        </Alert>
    );
}
