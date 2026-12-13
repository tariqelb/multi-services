// src/Components/Reviews/ReviewCard.jsx
// One review in every service: who, stars, "Verified" with what was rated
// (ride, job, rent...), the details, the comment, the date, the answer of the
// reviewed person. The reviewed person can answer once; others can report it.

import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Avatar, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Link, Rating, Stack, TextField, Typography } from "@mui/material";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import ReplyRoundedIcon from "@mui/icons-material/ReplyRounded";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";

import axiosInstance from "../../api/axiosInstance";
import getImageUrl from "../../utils/getImageUrl";
import { criteriaLabel, formatDay, langOf, personName, subjectLabel } from "./reviewServices";

export default function ReviewCard({ review, person = review.reviewer, onChanged, canReport = false, highlight = false, actions = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [replying, setReplying] = useState(false);
    const [reply, setReply] = useState(review.reply?.text || "");
    const [reporting, setReporting] = useState(false);
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const criteria = Object.entries(review.criteria || {});

    const sendReply = async (remove = false) => {
        try {
            setBusy(true);
            setError("");
            const { data } = remove ? await axiosInstance.delete(`/reviews/${review.id}/reply`) : await axiosInstance.put(`/reviews/${review.id}/reply`, { text: reply });
            setReplying(false);
            onChanged?.(data.review);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.actionFailed", "Something went wrong. Please try again."));
        } finally {
            setBusy(false);
        }
    };
    const sendReport = async () => {
        try {
            setBusy(true);
            await axiosInstance.post(`/reviews/${review.id}/report`, { reason });
            setReporting(false);
            setNotice(t("reviews.reported", "Thank you. The team will check this review."));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.actionFailed", "Something went wrong. Please try again."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3, border: highlight ? "2px solid" : "1px solid", borderColor: highlight ? "primary.light" : "divider", bgcolor: highlight ? "tint.EFF6FF" : "background.paper" }}>
            <Stack direction="row" spacing={1.5}>
                <Avatar src={getImageUrl(person?.profileImage) || undefined} alt={personName(person)} sx={{ width: 42, height: 42, bgcolor: "tint.DBEAFE", color: "tintText.1D4ED8", fontWeight: 800 }}>
                    {(person?.firstName || "?").charAt(0).toUpperCase()}
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Typography sx={{ fontWeight: 700 }}>{personName(person)}</Typography>
                        <Rating value={review.rating} readOnly size="small" />
                        {review.verified ? (
                            <Chip size="small" color="success" variant="outlined" icon={<VerifiedRoundedIcon />} label={review.subject?.type ? `${t("reviews.verified", "Verified")} · ${subjectLabel(t, review.subject.type)}` : t("reviews.verified", "Verified")} sx={{ height: 22 }} />
                        ) : (
                            <Chip size="small" variant="outlined" label={t("reviews.profileReview", "Profile review")} sx={{ height: 22 }} />
                        )}
                    </Stack>
                    {review.subject?.title &&
                        (review.subject.link ? (
                            <Link component={RouterLink} to={review.subject.link} variant="caption" sx={{ display: "block", overflowWrap: "anywhere" }}>
                                {review.subject.title}
                            </Link>
                        ) : (
                            <Typography variant="caption" sx={{ display: "block", color: "text.secondary", overflowWrap: "anywhere" }}>
                                {review.subject.title}
                            </Typography>
                        ))}
                    {criteria.length > 0 && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mt: 0.75 }}>
                            {criteria.map(([key, value]) => (
                                <Chip key={key} size="small" label={`${criteriaLabel(t, key)} ${value}/5`} sx={{ height: 22, bgcolor: "neutral.100" }} />
                            ))}
                        </Stack>
                    )}
                    {review.comment && (
                        <Typography variant="body2" sx={{ mt: 0.75, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                            {review.comment}
                        </Typography>
                    )}
                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
                        {formatDay(review.createdAt, lang)}
                        {review.editedAt ? ` · ${t("reviews.edited", "edited")}` : ""}
                    </Typography>

                    {review.reply && !replying && (
                        <Box sx={{ mt: 1.25, p: 1.25, borderRadius: 2, bgcolor: "neutral.50", borderInlineStart: "3px solid #94A3B8" }}>
                            <Typography variant="caption" sx={{ fontWeight: 800, color: "text.secondary" }}>
                                {t("reviews.replyTitle", "Answer")}
                            </Typography>
                            <Typography variant="body2" sx={{ whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                                {review.reply.text}
                            </Typography>
                        </Box>
                    )}

                    {replying && (
                        <Stack spacing={1} sx={{ mt: 1.25 }}>
                            <TextField
                                size="small"
                                multiline
                                minRows={2}
                                value={reply}
                                onChange={(event) => setReply(event.target.value)}
                                placeholder={t("reviews.replyPlaceholder", "Thank the client, or explain what happened, politely.")}
                                slotProps={{ htmlInput: { maxLength: 500 } }}
                            />
                            <Stack direction="row" spacing={1}>
                                <Button size="small" variant="contained" disabled={busy || reply.trim().length < 2} onClick={() => sendReply(false)}>
                                    {t("reviews.replySend", "Publish my answer")}
                                </Button>
                                {review.reply && (
                                    <Button size="small" color="error" disabled={busy} onClick={() => sendReply(true)}>
                                        {t("reviews.replyDelete", "Delete my answer")}
                                    </Button>
                                )}
                                <Button size="small" onClick={() => setReplying(false)}>
                                    {t("reviews.cancel", "Cancel")}
                                </Button>
                            </Stack>
                        </Stack>
                    )}

                    {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
                    {notice && <Alert severity="success" sx={{ mt: 1 }} onClose={() => setNotice("")}>{notice}</Alert>}

                    {(review.canReply || (canReport && !review.mine) || actions) && !replying && (
                        <Stack direction="row" spacing={0.5} useFlexGap sx={{ mt: 0.75, flexWrap: "wrap" }}>
                            {review.canReply && (
                                <Button size="small" startIcon={<ReplyRoundedIcon />} onClick={() => setReplying(true)} sx={{ textTransform: "none" }}>
                                    {review.reply ? t("reviews.replyEdit", "Change my answer") : t("reviews.reply", "Answer")}
                                </Button>
                            )}
                            {canReport && !review.mine && !review.canReply && (
                                <Button size="small" color="inherit" startIcon={<FlagOutlinedIcon />} onClick={() => setReporting(true)} sx={{ textTransform: "none", color: "text.secondary" }}>
                                    {t("reviews.report", "Report")}
                                </Button>
                            )}
                            {actions}
                        </Stack>
                    )}
                </Box>
            </Stack>

            <Dialog open={reporting} onClose={() => setReporting(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>{t("reviews.reportTitle", "Report this review")}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                        {t("reviews.reportText", "Insults, personal information, a fake review or a review about someone else: tell us what is wrong.")}
                    </Typography>
                    <TextField fullWidth multiline minRows={2} size="small" value={reason} onChange={(event) => setReason(event.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }} />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setReporting(false)}>{t("reviews.cancel", "Cancel")}</Button>
                    <Button variant="contained" color="error" disabled={busy} onClick={sendReport}>
                        {t("reviews.reportSend", "Send")}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
