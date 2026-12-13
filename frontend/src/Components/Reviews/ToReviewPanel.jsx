// src/Components/Reviews/ToReviewPanel.jsx
// "To review" in one service:
//   - deals I made and can still rate (rides, trips, transports, jobs, rents...);
//   - deals clients said they made with me: confirm or decline (property,
//     vehicles, daily worker);
//   - my declarations still waiting for the owner.
// API: GET /api/reviews/:service/to-review, POST /reviews/:service/deals/:type/:id,
//      PATCH /api/deals/:id, DELETE /api/deals/:id

import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Link, Paper, Stack, Typography } from "@mui/material";
import StarOutlineRoundedIcon from "@mui/icons-material/StarOutlineRounded";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";

import axiosInstance from "../../api/axiosInstance";
import getImageUrl from "../../utils/getImageUrl";
import WriteReviewDialog from "./WriteReviewDialog";
import { formatDay, langOf, personName, subjectLabel } from "./reviewServices";

function Row({ person, title, subtitle, link, actions }) {
    return (
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: "14px" }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
                    <Avatar src={getImageUrl(person?.profileImage) || undefined} sx={{ width: 40, height: 40, bgcolor: "tint.DBEAFE", color: "tintText.1D4ED8", fontWeight: 800 }}>
                        {(person?.firstName || "?").charAt(0).toUpperCase()}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700, overflowWrap: "anywhere" }}>{title}</Typography>
                        {link ? (
                            <Link component={RouterLink} to={link} variant="body2" sx={{ overflowWrap: "anywhere" }}>
                                {subtitle}
                            </Link>
                        ) : (
                            <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                </Stack>
                <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                    {actions}
                </Stack>
            </Stack>
        </Paper>
    );
}

export default function ToReviewPanel({ service, onCount }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [rating, setRating] = useState(null);

    const load = useCallback(async () => {
        try {
            const { data: body } = await axiosInstance.get(`/reviews/${service}/to-review`);
            setData(body);
            onCount?.(body.deals.length + body.toConfirm.length);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.loadFailed", "Unable to load the reviews."));
        }
    }, [service, t, onCount]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const act = async (call, message) => {
        try {
            setError("");
            await call();
            setNotice(message);
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("reviews.actionFailed", "Something went wrong. Please try again."));
        }
    };
    const rate = async (deal, body) => {
        await axiosInstance.post(`/reviews/${service}/deals/${deal.subject.type}/${deal.subject.id}`, { ...body, userId: deal.reviewedUser });
        setRating(null);
        setNotice(t("reviews.published", "Thank you! Your review is published."));
        await load();
    };

    if (!data && !error) return <Stack sx={{ alignItems: "center", py: 6 }}><CircularProgress /></Stack>;
    const empty = data && !data.deals.length && !data.toConfirm.length && !data.declared.length;

    return (
        <Stack spacing={2.5}>
            {error && <Alert severity="error">{error}</Alert>}
            {notice && (
                <Alert severity="success" onClose={() => setNotice("")}>
                    {notice}
                </Alert>
            )}
            {empty && (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3, color: "text.secondary" }}>
                    <TaskAltRoundedIcon sx={{ fontSize: 44, color: "text.disabled" }} />
                    <Typography sx={{ fontWeight: 700, color: "text.primary" }}>{t("reviews.toReview.empty", "Nothing to rate for now")}</Typography>
                    <Typography variant="body2">{t("reviews.toReview.emptyHint", "After each finished deal (ride, job, rent…) you can rate the other person here, for 60 days.")}</Typography>
                </Stack>
            )}

            {data?.toConfirm?.length > 0 && (
                <Stack spacing={1.25}>
                    <Typography sx={{ fontWeight: 800 }}>{t("reviews.toReview.toConfirm", "Clients say they made a deal with you")}</Typography>
                    {data.toConfirm.map((deal) => (
                        <Row
                            key={deal.id}
                            person={deal.person}
                            title={personName(deal.person)}
                            subtitle={`${subjectLabel(t, deal.kind)} · ${deal.title}${deal.note ? ` — “${deal.note}”` : ""}`}
                            link={deal.link}
                            actions={
                                <>
                                    <Button size="small" variant="contained" color="success" onClick={() => act(() => axiosInstance.patch(`/deals/${deal.id}`, { action: "confirm" }), t("reviews.toReview.confirmed", "Confirmed. You can now rate each other."))}>
                                        {t("reviews.toReview.confirm", "Confirm")}
                                    </Button>
                                    <Button size="small" color="inherit" onClick={() => act(() => axiosInstance.patch(`/deals/${deal.id}`, { action: "decline" }), t("reviews.toReview.declinedNotice", "Declined."))}>
                                        {t("reviews.toReview.decline", "Not true")}
                                    </Button>
                                </>
                            }
                        />
                    ))}
                </Stack>
            )}

            {data?.deals?.length > 0 && (
                <Stack spacing={1.25}>
                    <Typography sx={{ fontWeight: 800 }}>{t("reviews.toReview.title", "Rate your last deals")}</Typography>
                    {data.deals.map((deal) => (
                        <Row
                            key={`${deal.subject.type}:${deal.subject.id}:${deal.reviewedUser}`}
                            person={deal.person}
                            title={`${personName(deal.person)}${deal.role === "client" ? ` · ${t("reviews.toReview.client", "client")}` : ""}`}
                            subtitle={[subjectLabel(t, deal.dealKind || deal.subject.type), deal.subject.title, formatDay(deal.endedAt, lang)].filter(Boolean).join(" · ")}
                            link={deal.subject.link}
                            actions={
                                <Button size="small" variant="contained" startIcon={<StarOutlineRoundedIcon />} onClick={() => setRating(deal)}>
                                    {t("reviews.rateNow", "Rate")}
                                </Button>
                            }
                        />
                    ))}
                </Stack>
            )}

            {data?.declared?.length > 0 && (
                <Stack spacing={1.25}>
                    <Typography sx={{ fontWeight: 800 }}>{t("reviews.toReview.declared", "Waiting for the owner's confirmation")}</Typography>
                    {data.declared.map((deal) => (
                        <Row
                            key={deal.id}
                            person={deal.person}
                            title={personName(deal.person)}
                            subtitle={`${subjectLabel(t, deal.kind)} · ${deal.title}`}
                            link={deal.link}
                            actions={
                                <>
                                    <Chip size="small" color={deal.status === "declined" ? "error" : "warning"} label={deal.status === "declined" ? t("reviews.toReview.declined", "Not confirmed") : t("reviews.toReview.waiting", "Waiting")} />
                                    <Button size="small" color="inherit" onClick={() => act(() => axiosInstance.delete(`/deals/${deal.id}`), t("reviews.toReview.withdrawn", "Removed."))}>
                                        {t("reviews.toReview.withdraw", "Remove")}
                                    </Button>
                                </>
                            }
                        />
                    ))}
                </Stack>
            )}

            {rating && (
                <WriteReviewDialog
                    open
                    kind="deal"
                    role={rating.role}
                    criteria={data?.criteria || []}
                    person={rating.person}
                    subject={{ ...rating.subject, type: rating.dealKind || rating.subject.type }}
                    onClose={() => setRating(null)}
                    onSubmit={(body) => rate(rating, body)}
                />
            )}
        </Stack>
    );
}
