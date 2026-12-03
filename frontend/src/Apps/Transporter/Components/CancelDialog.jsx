// src/Apps/Transporter/Components/CancelDialog.jsx
// Cancel a request or a ride, with a reason.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Radio, RadioGroup, Typography } from "@mui/material";

import { reasonLabel } from "../transporterFormat";

export default function CancelDialog({ open, onClose, onConfirm, reasons = [], busy = false, title, text }) {
    const { t } = useTranslation();
    const [reason, setReason] = useState(reasons[0] || "other");
    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs">
            <DialogTitle sx={{ fontWeight: 800 }}>{title || t("transporterApp.cancel.title", "Cancel?")}</DialogTitle>
            <DialogContent>
                {text && <Typography sx={{ color: "text.secondary", mb: 1.5 }}>{text}</Typography>}
                {reasons.length > 0 && (
                    <RadioGroup value={reason} onChange={(event) => setReason(event.target.value)}>
                        {reasons.map((value) => (
                            <FormControlLabel key={value} value={value} control={<Radio />} label={reasonLabel(t, value)} />
                        ))}
                    </RadioGroup>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={busy}>{t("transporterApp.actions.keep", "Keep it")}</Button>
                <Button color="error" variant="contained" onClick={() => onConfirm(reason)} disabled={busy}>
                    {t("transporterApp.cancel.confirm", "Cancel")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
