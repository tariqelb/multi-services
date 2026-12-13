// src/Components/Reviews/WriteReviewDialog.jsx
// Write or change a review, in every service:
//   kind "profile"  overall review of a provider (a comment is required)
//   kind "deal"     one ride, job, rent... (stars are enough)
// The details (punctuality, quality...) are offered when a client rates a provider.
//   onSubmit({ rating, comment, criteria }) -> Promise (throws to show its message)

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Rating, Stack, TextField, Typography } from "@mui/material";

import { criteriaLabel, personName, subjectLabel } from "./reviewServices";

export default function WriteReviewDialog({ open, onClose, onSubmit, kind = "deal", role = "provider", criteria = [], person = null, subject = null, initial = null }) {
    const { t } = useTranslation();
    const [rating, setRating] = useState(initial?.rating || 0);
    const [comment, setComment] = useState(initial?.comment || "");
    const [details, setDetails] = useState(initial?.criteria || {});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const showCriteria = role === "provider" && criteria.length > 0;
    const commentOk = kind !== "profile" || comment.trim().length >= 3;

    const submit = async () => {
        try {
            setBusy(true);
            setError("");
            await onSubmit({ rating, comment: comment.trim(), criteria: showCriteria ? details : {} });
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || t("reviews.saveFailed", "Unable to save your review."));
        } finally {
            setBusy(false);
        }
    };

    const title =
        kind === "profile"
            ? initial
                ? t("reviews.write.editTitle", "Change your review")
                : t("reviews.write.profileTitle", "Your review of {{name}}", { name: personName(person) })
            : role === "client"
              ? t("reviews.write.clientTitle", "Rate the client {{name}}", { name: personName(person) })
              : t("reviews.write.dealTitle", "Rate {{name}}", { name: personName(person) });

    return (
        <Dialog open={open} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 800 }}>{title}</DialogTitle>
            <DialogContent>
                {subject?.type && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                        {subjectLabel(t, subject.type)}
                        {subject.title ? ` · ${subject.title}` : ""}
                    </Typography>
                )}
                {kind === "profile" && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                        {t("reviews.write.profileHint", "Your overall opinion of this person, once. You can change it later. Each deal can also be rated on its own.")}
                    </Typography>
                )}
                <Stack spacing={2} sx={{ mt: 1 }}>
                    <Box>
                        <Typography sx={{ fontWeight: 700 }}>{t("reviews.write.stars", "Your rating")}</Typography>
                        <Rating value={rating} onChange={(_event, value) => setRating(value || 0)} size="large" />
                    </Box>
                    {showCriteria && (
                        <Box>
                            <Typography sx={{ fontWeight: 700 }}>{t("reviews.write.details", "Details (optional)")}</Typography>
                            <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" }, mt: 0.5 }}>
                                {criteria.map((key) => (
                                    <Stack key={key} direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", p: 0.75, borderRadius: 2, bgcolor: "neutral.50", minWidth: 0 }}>
                                        <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0 }} noWrap>
                                            {criteriaLabel(t, key)}
                                        </Typography>
                                        <Rating size="small" value={details[key] || 0} onChange={(_event, value) => setDetails((current) => ({ ...current, [key]: value || undefined }))} />
                                    </Stack>
                                ))}
                            </Box>
                        </Box>
                    )}
                    <TextField
                        label={kind === "profile" ? t("reviews.write.comment", "Your review") : t("reviews.write.commentOptional", "A few words (optional)")}
                        placeholder={t("reviews.write.placeholder", "What went well, what could be better…")}
                        multiline
                        minRows={3}
                        value={comment}
                        onChange={(event) => setComment(event.target.value)}
                        slotProps={{ htmlInput: { maxLength: 1000 } }}
                        helperText={kind === "profile" ? t("reviews.write.commentHint", "3 characters at least. No phone numbers or insults.") : " "}
                    />
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={busy}>
                    {t("reviews.cancel", "Cancel")}
                </Button>
                <Button variant="contained" disabled={busy || !rating || !commentOk} onClick={submit}>
                    {initial ? t("reviews.write.save", "Save") : t("reviews.write.publish", "Publish")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
