// src/Apps/DailyWorker/Components/WorkerReviews.jsx
// Reviews of a worker: rating summary (average, bars 5..1), my review
// (add / change / delete) and the list with "load more".
// Used on the worker page and in "My publications" (readOnly: my own reviews).

import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, CircularProgress, Divider, LinearProgress, Rating, Stack, TextField, Typography } from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";

import axiosInstance from "../../../api/axiosInstance";
import WorkerAvatar from "./WorkerAvatar";
import { fullName } from "../workerFormat";

const formatDay = (value, lang) =>
    value ? new Date(value).toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

function Summary({ rating }) {
    const { t } = useTranslation();
    const total = rating?.totalReviews || 0;
    return (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 2, sm: 4 }} sx={{ alignItems: { sm: "center" } }}>
            <Box sx={{ textAlign: "center", minWidth: 140 }}>
                <Typography sx={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{total ? rating.averageRating.toFixed(1) : "–"}</Typography>
                <Rating value={rating?.averageRating || 0} precision={0.1} readOnly sx={{ mt: 0.5 }} />
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("workersApp.reviews.count", "{{count}} reviews", { count: total })}
                </Typography>
            </Box>
            <Stack spacing={0.5} sx={{ flex: 1 }}>
                {[5, 4, 3, 2, 1].map((stars) => {
                    const count = rating?.distribution?.[stars] || 0;
                    return (
                        <Stack key={stars} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <Typography variant="body2" sx={{ width: 14, textAlign: "end", fontWeight: 700 }}>
                                {stars}
                            </Typography>
                            <StarRoundedIcon sx={{ fontSize: 16, color: "#F59E0B" }} />
                            <LinearProgress variant="determinate" value={total ? (count / total) * 100 : 0} sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "neutral.100", "& .MuiLinearProgress-bar": { bgcolor: "#F59E0B" } }} />
                            <Typography variant="caption" sx={{ width: 24, color: "text.secondary" }}>
                                {count}
                            </Typography>
                        </Stack>
                    );
                })}
            </Stack>
        </Stack>
    );
}

function ReviewItem({ review }) {
    const { i18n } = useTranslation();
    const lang = String(i18n.language || "en").slice(0, 2);
    return (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
            <WorkerAvatar src={review.reviewer?.profileImage} name={fullName(review.reviewer)} size={40} />
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 700 }}>{fullName(review.reviewer)}</Typography>
                    <Rating value={review.rating} readOnly size="small" />
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {formatDay(review.updatedAt || review.createdAt, lang)}
                    </Typography>
                </Stack>
                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                    {review.comment}
                </Typography>
            </Box>
        </Stack>
    );
}

export default function WorkerReviews({ userId, readOnly = false, onRatingChange }) {
    const { t } = useTranslation();
    const [state, setState] = useState({ reviews: [], rating: null, myReview: null, canReview: false, page: 1, hasMore: false, loading: true, error: "" });
    const [form, setForm] = useState({ rating: 0, comment: "" });
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState("");
    const [notice, setNotice] = useState("");

    const load = useCallback(
        async (page = 1) => {
            try {
                const { data } = await axiosInstance.get(`/workers/reviews/${userId}`, { params: { page, limit: 10 } });
                setState((current) => ({
                    reviews: page === 1 ? data.reviews : [...current.reviews, ...data.reviews],
                    rating: data.rating,
                    myReview: data.myReview,
                    canReview: data.canReview,
                    page,
                    hasMore: data.pagination.hasMore,
                    loading: false,
                    error: "",
                }));
                if (page === 1) {
                    setForm(data.myReview ? { rating: data.myReview.rating, comment: data.myReview.comment } : { rating: 0, comment: "" });
                    onRatingChange?.(data.rating);
                }
            } catch (error) {
                setState((current) => ({ ...current, loading: false, error: error.response?.data?.message || t("workersApp.reviews.error", "Unable to load reviews.") }));
            }
        },
        [userId, t, onRatingChange]
    );

    useEffect(() => {
        if (userId) load(1);
    }, [userId, load]);

    const save = async () => {
        setSaving(true);
        setFormError("");
        try {
            const { data } = await axiosInstance.put(`/workers/reviews/${userId}`, form);
            setNotice(data.message || "");
            setEditing(false);
            await load(1);
        } catch (error) {
            setFormError(error.response?.data?.message || t("workersApp.reviews.saveError", "Unable to save your review."));
        } finally {
            setSaving(false);
        }
    };
    const remove = async () => {
        setSaving(true);
        try {
            await axiosInstance.delete(`/workers/reviews/${userId}`);
            setNotice(t("workersApp.reviews.deleted", "Your review is deleted."));
            setEditing(false);
            await load(1);
        } catch (error) {
            setFormError(error.response?.data?.message || t("workersApp.reviews.saveError", "Unable to save your review."));
        } finally {
            setSaving(false);
        }
    };

    if (state.loading) {
        return (
            <Stack sx={{ alignItems: "center", py: 4 }}>
                <CircularProgress size={28} />
            </Stack>
        );
    }

    const { myReview } = state;
    const showForm = !readOnly && state.canReview && (editing || !myReview);
    const others = state.reviews.filter((review) => review.id !== myReview?.id);

    return (
        <Stack spacing={2.5}>
            {state.error && <Alert severity="error">{state.error}</Alert>}
            {notice && (
                <Alert severity="success" onClose={() => setNotice("")}>
                    {notice}
                </Alert>
            )}
            <Summary rating={state.rating} />

            {!readOnly && !state.canReview && !myReview && (
                <Alert severity="info" icon={<RateReviewOutlinedIcon />} action={<Button color="inherit" size="small" component={RouterLink} to="/login">{t("workersApp.reviews.signIn", "Sign in")}</Button>}>
                    {t("workersApp.reviews.signInHint", "Sign in to review this worker.")}
                </Alert>
            )}

            {showForm && (
                <Box sx={{ p: 2, borderRadius: 3, border: "1px solid", borderColor: "divider", bgcolor: "neutral.50" }}>
                    <Typography sx={{ fontWeight: 800 }}>{myReview ? t("workersApp.reviews.editTitle", "Change your review") : t("workersApp.reviews.formTitle", "Worked with him? Leave a review")}</Typography>
                    <Rating value={form.rating} onChange={(_, value) => setForm((current) => ({ ...current, rating: value || 0 }))} size="large" sx={{ my: 1 }} />
                    <TextField
                        fullWidth
                        multiline
                        minRows={2}
                        size="small"
                        placeholder={t("workersApp.reviews.placeholder", "Quality of the work, punctuality, price, cleanliness…")}
                        value={form.comment}
                        onChange={(event) => setForm((current) => ({ ...current, comment: event.target.value }))}
                        slotProps={{ htmlInput: { maxLength: 1000 } }}
                    />
                    {formError && <Alert severity="error" sx={{ mt: 1.5 }}>{formError}</Alert>}
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                        <Button variant="contained" onClick={save} disabled={saving || !form.rating || form.comment.trim().length < 3}>
                            {myReview ? t("workersApp.reviews.update", "Save my review") : t("workersApp.reviews.submit", "Publish my review")}
                        </Button>
                        {myReview && (
                            <Button onClick={() => setEditing(false)} disabled={saving}>
                                {t("workersApp.form.cancel", "Cancel")}
                            </Button>
                        )}
                    </Stack>
                </Box>
            )}

            {myReview && !editing && !readOnly && (
                <Box sx={{ p: 2, borderRadius: 3, border: "2px solid", borderColor: "primary.light", bgcolor: "tint.EFF6FF" }}>
                    <Typography variant="overline" sx={{ color: "primary.main" }}>
                        {t("workersApp.reviews.yours", "Your review")}
                    </Typography>
                    <ReviewItem review={myReview} />
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                        <Button size="small" onClick={() => setEditing(true)}>
                            {t("workersApp.reviews.change", "Change")}
                        </Button>
                        <Button size="small" color="error" onClick={remove} disabled={saving}>
                            {t("workersApp.reviews.delete", "Delete")}
                        </Button>
                    </Stack>
                </Box>
            )}

            {others.length === 0 && !myReview ? (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {readOnly ? t("workersApp.reviews.noneMine", "No review yet. Ask your clients to rate you on your worker page.") : t("workersApp.reviews.none", "No review yet. Be the first!")}
                </Typography>
            ) : (
                <Stack spacing={2} divider={<Divider flexItem />}>
                    {others.map((review) => (
                        <ReviewItem key={review.id} review={review} />
                    ))}
                </Stack>
            )}
            {state.hasMore && (
                <Button onClick={() => load(state.page + 1)} sx={{ alignSelf: "center" }}>
                    {t("workersApp.reviews.more", "More reviews")}
                </Button>
            )}
        </Stack>
    );
}
