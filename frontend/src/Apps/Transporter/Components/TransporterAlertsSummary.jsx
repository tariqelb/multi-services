// src/Apps/Transporter/Components/TransporterAlertsSummary.jsx
// One line about how I am told of new requests (on / off, ring tone, WhatsApp)
// and a button to change it in Settings, where the full settings are.

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import NotificationsOffOutlinedIcon from "@mui/icons-material/NotificationsOffOutlined";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";

import { readAlertPrefs } from "../transporterAlerts";
import { ALERTS_ANCHOR } from "./TransporterAlertSettings";

export default function TransporterAlertsSummary({ alerts = {}, stacked = false, sx }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const on = alerts.requests !== false;
    const sound = readAlertPrefs().sound !== false;
    const state = (value) => (value ? t("transporterApp.alertsSummary.on", "on") : t("transporterApp.alertsSummary.off", "off"));

    return (
        <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2 }, borderRadius: "16px", ...sx }}>
            <Stack direction={stacked ? "column" : { xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: stacked ? "stretch" : { sm: "center" }, justifyContent: "space-between" }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start", minWidth: 0 }}>
                    <Box sx={{ width: 38, height: 38, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: on ? "tint.ECFEFF" : "neutral.100", color: on ? "#0891B2" : "text.disabled" }}>
                        {on ? <NotificationsActiveRoundedIcon /> : <NotificationsOffOutlinedIcon />}
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }}>
                            {on ? t("transporterApp.alertsSummary.onTitle", "New requests: you are notified") : t("transporterApp.alertsSummary.offTitle", "New requests: notifications are off")}
                        </Typography>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 0.5 }}>
                            <Chip size="small" variant="outlined" label={`${t("transporterApp.alertsSummary.sound", "Ring tone")}: ${state(on && sound)}`} />
                            <Chip size="small" variant="outlined" label={`WhatsApp: ${state(on && alerts.whatsapp)}`} />
                        </Stack>
                    </Box>
                </Stack>
                <Button variant="outlined" startIcon={<TuneRoundedIcon />} onClick={() => navigate(`/setting#${ALERTS_ANCHOR}`)} sx={{ flexShrink: 0, textTransform: "none", fontWeight: 700 }}>
                    {t("transporterApp.alertsSummary.change", "Alert settings")}
                </Button>
            </Stack>
        </Paper>
    );
}
