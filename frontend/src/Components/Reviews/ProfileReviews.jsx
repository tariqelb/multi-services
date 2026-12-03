// src/Components/Reviews/ProfileReviews.jsx
//
// Reviews of a person in one service, the same block on every profile page
// (property, vehicles, daily worker, taxi driver, transporter):
//   - rating summary (average, bars, verified, details);
//   - my overall review: write it once (after a contact or a deal), change or delete it;
//   - my finished deals with this person that I can still rate;
//   - all reviews, or only profile / verified ones, with "More".
//   <ProfileReviews service="workers" userId={profile.userId} />
//   readOnly: my own page (I see the reviews and can answer them).
// API: /api/reviews/:service/users/:userId (main).

import { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import StarOutlineRoundedIcon from "@mui/icons-material/StarOutlineRounded";

import axiosInstance from "../../api/axiosInstance";
import RatingSummary from "./RatingSummary";
import ReviewCard from "./ReviewCard";
import WriteReviewDialog from "./WriteReviewDialog";
import { personName, subjectLabel } from "./reviewServices";

const FILTERS = ["all", "deal", "profile"];

export default function ProfileReviews({ service, userId, name = "", readOnly = false, onSummary }) {
    const { t } = useTranslation();
    const [filter, setFilter] = useState("all");
    const [data, setData] = useState(null);
    const [reviews, setReviews] = useState([]);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [dialog, setDialog] = useState(null);
    // The page may show the average elsewhere (header): told on each first page.
    const onSummaryRef = useRef(onSummary);
    useEffect(() => {
        onSummaryRef.current = onSummary;
    }, [onSummary]);

    const load = useCallback(
        async (nextPage = 1, kind = filter) => {
            try {
                setLoading(true);
                const { data: body } = await axiosInstance.get(`/reviews/${service}/users/${userId}`, { params: { page: nextPage, limit: 10, kind: kind === "all" ? undefined : kind } });
                setData(body);
                setReviews((current) => (nextPage === 1 ? body.reviews : [...current, ...body.reviews]));
                setPage(nextPage);
                setError("");
                if (nextPage === 1) onSummaryRef.current?.(body.summary);
            } catch (requestError) {
                setError(requestError.response?.data?.message || t("reviews.loadFailed", "Unable to load the reviews."));
            } finally {
                setLoading(false);
            }
        },
        [service, userId, filter, t]
    );

    useEffect(() => {
        if (!userId) return;
        (async () => {
            await load(1, filter);
        })();
    }, [userId, filter, load]);

    const viewer = data?.viewer || null;
    const mine = viewer?.myProfileReview || null;
    const person = { firstName: name || data?.reviews?.[0]?.reviewedName || "" };

    const saveProfile = async (body) => {
        await axiosInstance.put(`/reviews/${service}/users/${userId}/profile`, body);
        setDialog(null);
        setNotice(mine ? t("reviews.updated", "Your review is changed.") : t("reviews.published", "Thank you! Your review is published."));
        await load(1);
    };
    const deleteProfile = async () => {
        try {
            await axiosInstance.delete(`/reviews/${service}/users/${userId}/profile`);
            setNotice(t("reviews.deleted", "Your review is deleted."));
            await load(1);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.actionFailed", "Something went wrong. Please try again."));
        }
    };
    const rateDeal = async (deal, body) => {
        await axiosInstance.post(`/reviews/${service}/deals/${deal.subject.type}/${deal.subject.id}`, { ...body, userId: deal.reviewedUser });
        setDialog(null);
        setNotice(t("reviews.published", "Thank you! Your review is published."));
        await load(1);
    };
    const replaceReview = (updated) => setReviews((current) => current.map((review) => (review.id === updated.id ? updated : review)));

    const reasonText = {
        noContact: t("reviews.reason.noContact", "You can review this profile after you contacted this person or made a deal together."),
        notProvider: t("reviews.reason.notProvider", "This person has no profile to review here yet."),
    };

    return (
        <Stack spacing={2.5}>
            {error && <Alert severity="error">{error}</Alert>}
            {notice && (
                <Alert severity="success" onClose={() => setNotice("")}>
                    {notice}
                </Alert>
            )}

            {data && <RatingSummary summary={data.summary} />}

            {!readOnly && data && !viewer && (
                <Alert
                    severity="info"
                    icon={<RateReviewOutlinedIcon />}
                    action={
                        <Button color="inherit" size="small" component={RouterLink} to="/login">
                            {t("reviews.signIn", "Sign in")}
                        </Button>
                    }
                >
                    {t("reviews.signInHint", "Sign in to review this profile.")}
                </Alert>
            )}

            {!readOnly && viewer && !viewer.self && (
                <Stack spacing={1.25}>
                    {(viewer.pendingDeals || []).map((deal) => (
                        <Alert
                            key={`${deal.subject.type}:${deal.subject.id}:${deal.reviewedUser}`}
                            severity="success"
                            icon={<StarOutlineRoundedIcon />}
                            action={
                                <Button color="inherit" size="small" variant="outlined" onClick={() => setDialog({ kind: "deal", deal })} sx={{ whiteSpace: "nowrap" }}>
                                    {t("reviews.rateNow", "Rate")}
                                </Button>
                            }
                        >
                            {t("reviews.pendingDeal", "{{subject}} with {{name}}: how was it?", { subject: `${subjectLabel(t, deal.dealKind || deal.subject.type)}${deal.subject.title ? ` · ${deal.subject.title}` : ""}`, name: personName(deal.person) })}
                        </Alert>
                    ))}
                    {mine ? (
                        <ReviewCard
                            review={mine}
                            highlight
                            actions={
                                <>
                                    <Button size="small" onClick={() => setDialog({ kind: "profile" })} sx={{ textTransform: "none" }}>
                                        {t("reviews.change", "Change")}
                                    </Button>
                                    <Button size="small" color="error" onClick={deleteProfile} sx={{ textTransform: "none" }}>
                                        {t("reviews.delete", "Delete")}
                                    </Button>
                                </>
                            }
                        />
                    ) : viewer.canReviewProfile ? (
                        <Box sx={{ p: 2, borderRadius: 3, border: "1px dashed", borderColor: "primary.light", bgcolor: "#F8FAFF" }}>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                                <Box>
                                    <Typography sx={{ fontWeight: 800 }}>{t("reviews.writeTitle", "You know this person? Leave a review")}</Typography>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("reviews.writeHint", "One overall review per profile. Each deal (ride, job, rent…) can also be rated.")}
                                    </Typography>
                                </Box>
                                <Button variant="contained" startIcon={<RateReviewOutlinedIcon />} onClick={() => setDialog({ kind: "profile" })} sx={{ flexShrink: 0 }}>
                                    {t("reviews.writeButton", "Write a review")}
                                </Button>
                            </Stack>
                        </Box>
                    ) : (
                        viewer.reason &&
                        reasonText[viewer.reason] && (
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                {reasonText[viewer.reason]}
                            </Typography>
                        )
                    )}
                </Stack>
            )}

            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                {FILTERS.map((value) => (
                    <Chip
                        key={value}
                        clickable
                        color={filter === value ? "primary" : "default"}
                        variant={filter === value ? "filled" : "outlined"}
                        label={t(`reviews.filters.${value}`, { all: "All", deal: "Verified", profile: "Profile" }[value])}
                        onClick={() => setFilter(value)}
                    />
                ))}
            </Stack>

            {loading && !reviews.length ? (
                <Stack sx={{ alignItems: "center", py: 4 }}>
                    <CircularProgress size={28} />
                </Stack>
            ) : reviews.filter((review) => review.id !== mine?.id).length === 0 ? (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {readOnly ? t("reviews.noneMine", "No review yet. Ask your clients to rate you after each deal.") : t("reviews.none", "No review yet.")}
                </Typography>
            ) : (
                <Stack spacing={1.25}>
                    {reviews
                        .filter((review) => review.id !== mine?.id)
                        .map((review) => (
                            <ReviewCard key={review.id} review={review} canReport={Boolean(viewer)} onChanged={replaceReview} />
                        ))}
                </Stack>
            )}
            {data?.pagination?.hasMore && (
                <Button onClick={() => load(page + 1)} disabled={loading} sx={{ alignSelf: "center" }}>
                    {t("reviews.more", "More reviews")}
                </Button>
            )}

            {dialog && (
                <WriteReviewDialog
                    open
                    kind={dialog.kind}
                    role={dialog.kind === "deal" ? dialog.deal.role : "provider"}
                    criteria={data?.criteria || []}
                    person={dialog.kind === "deal" ? dialog.deal.person : person}
                    subject={dialog.kind === "deal" ? { ...dialog.deal.subject, type: dialog.deal.dealKind || dialog.deal.subject.type } : null}
                    initial={dialog.kind === "profile" ? mine : null}
                    onClose={() => setDialog(null)}
                    onSubmit={(body) => (dialog.kind === "deal" ? rateDeal(dialog.deal, body) : saveProfile(body))}
                />
            )}
        </Stack>
    );
}
