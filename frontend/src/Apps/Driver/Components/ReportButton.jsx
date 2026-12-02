// src/Apps/Driver/Components/ReportButton.jsx
// "Report this driver / client": a reason, a comment, sent to the team
// (Admin › Taxi Driver › Reports & blocking).
//   <ReportButton role="driver" userId={...} name="Said A." rideId={...} />

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, TextField, Typography } from "@mui/material";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";

import axiosInstance from "../../../api/axiosInstance";

const REPORT_REASONS = {
    driver: ["dangerousDriving", "rude", "overcharged", "noShow", "carCondition", "harassment", "fakeProfile", "other"],
    client: ["noShow", "rude", "didNotPay", "harassment", "fakeRequest", "other"],
};

const REASON_TEXTS = {
    dangerousDriving: "Dangerous driving",
    rude: "Rude or aggressive",
    overcharged: "Asked more than the agreed price",
    noShow: "Did not come",
    carCondition: "Taxi in bad condition or not the one shown",
    harassment: "Harassment or inappropriate behaviour",
    fakeProfile: "Fake profile or not a taxi driver",
    didNotPay: "Did not pay",
    fakeRequest: "Fake request",
    other: "Something else",
};

export default function ReportButton({ role, userId, name = "", rideId = null, tripId = null, size = "medium", fullWidth = true }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState("");
    const [comment, setComment] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [sent, setSent] = useState(false);

    if (!userId) return null;

    const send = async () => {
        try {
            setBusy(true);
            setError("");
            await axiosInstance.post("/driver/reports", { userId, role, reason, comment, rideId, tripId });
            setSent(true);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.report.failed", "Unable to send your report."));
        } finally {
            setBusy(false);
        }
    };

    const close = () => {
        setOpen(false);
        if (sent) {
            setReason("");
            setComment("");
        }
    };

    return (
        <>
            <Button color="inherit" size={size} fullWidth={fullWidth} startIcon={<FlagOutlinedIcon />} onClick={() => setOpen(true)} sx={{ color: "text.secondary", textTransform: "none" }} disabled={sent}>
                {sent
                    ? t("driverApp.report.sentShort", "Reported")
                    : role === "driver"
                      ? t("driverApp.report.driver", "Report this driver")
                      : t("driverApp.report.client", "Report this client")}
            </Button>
            <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
                <DialogTitle>{role === "driver" ? t("driverApp.report.driverTitle", "Report {{name}}", { name: name || t("driverApp.report.theDriver", "the driver") }) : t("driverApp.report.clientTitle", "Report {{name}}", { name: name || t("driverApp.report.theClient", "the client") })}</DialogTitle>
                <DialogContent>
                    {sent ? (
                        <Alert severity="success">{t("driverApp.report.sent", "Thank you. Our team checks every report and can block the person from the Taxi service.")}</Alert>
                    ) : (
                        <>
                            <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                                {t("driverApp.report.intro", "What happened? The person is not told who reported them.")}
                            </Typography>
                            <RadioGroup value={reason} onChange={(event) => setReason(event.target.value)}>
                                {REPORT_REASONS[role].map((value) => (
                                    <FormControlLabel key={value} value={value} control={<Radio size="small" />} label={t(`driverApp.report.reasons.${value}`, REASON_TEXTS[value])} />
                                ))}
                            </RadioGroup>
                            <TextField
                                fullWidth
                                multiline
                                minRows={3}
                                sx={{ mt: 1.5 }}
                                label={t("driverApp.report.comment", "Details (optional)")}
                                value={comment}
                                onChange={(event) => setComment(event.target.value)}
                                inputProps={{ maxLength: 1000 }}
                                required={reason === "other"}
                            />
                            {error && (
                                <Alert severity="error" sx={{ mt: 1.5 }}>
                                    {error}
                                </Alert>
                            )}
                        </>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button onClick={close}>{sent ? t("driverApp.report.close", "Close") : t("driverApp.actions.cancel", "Cancel")}</Button>
                    {!sent && (
                        <Button variant="contained" color="error" disabled={!reason || busy || (reason === "other" && comment.trim().length < 5)} onClick={send}>
                            {t("driverApp.report.send", "Send the report")}
                        </Button>
                    )}
                </DialogActions>
            </Dialog>
        </>
    );
}
