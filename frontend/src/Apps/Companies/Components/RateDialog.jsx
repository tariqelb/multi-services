// src/Apps/Companies/Components/RateDialog.jsx
// Rate after the work or the appointment: 1 to 5 stars and an optional comment.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Rating, Stack, TextField, Typography } from "@mui/material";

import axiosInstance from "../../../api/axiosInstance";

export default function RateDialog({ open, onClose, onDone, url, body = {}, title, subtitle }) {
    const { t } = useTranslation();
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const submit = async () => {
        try {
            setSaving(true);
            setError("");
            await axiosInstance.post(url, { ...body, rating, comment });
            onDone?.();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyApp.rate.failed", "Unable to save your rating."));
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
            <DialogTitle sx={{ fontWeight: 800 }}>{title || t("companyApp.rate.title", "Rate the company")}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ alignItems: "center", pt: 1 }}>
                    {subtitle && <Typography sx={{ color: "text.secondary", textAlign: "center" }}>{subtitle}</Typography>}
                    <Rating size="large" value={rating} onChange={(_, value) => setRating(value || 1)} />
                    <TextField
                        fullWidth
                        multiline
                        minRows={2}
                        label={t("companyApp.rate.comment", "Comment (optional)")}
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        slotProps={{ htmlInput: { maxLength: 1000 } }}
                    />
                    {error && <Alert severity="error" sx={{ width: "100%" }}>{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={saving}>{t("companyApp.actions.later", "Later")}</Button>
                <Button variant="contained" onClick={submit} disabled={saving}>{t("companyApp.rate.send", "Send")}</Button>
            </DialogActions>
        </Dialog>
    );
}
