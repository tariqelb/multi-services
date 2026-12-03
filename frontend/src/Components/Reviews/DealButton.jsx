// src/Components/Reviews/DealButton.jsx
//
// On a publication (property, vehicle, spare part) or a worker page: the
// client says he rented / bought / hired, the owner confirms, then both can
// rate the deal (a "Verified" review).
//   <DealButton service="vehicles" itemType="vehicle" itemId={id} kind="rent" ownerName="Said A." />
// Hidden for the owner and for visitors who are not signed in.
// API: GET /api/deals/item, POST /api/deals, DELETE /api/deals/:id,
//      POST /api/reviews/:service/deals/deal/:id

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, TextField, Typography } from "@mui/material";
import HandshakeOutlinedIcon from "@mui/icons-material/HandshakeOutlined";
import StarOutlineRoundedIcon from "@mui/icons-material/StarOutlineRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";

import axiosInstance from "../../api/axiosInstance";
import WriteReviewDialog from "./WriteReviewDialog";

const ACTION_TEXT = { rent: "I rented it", sale: "I bought it", job: "I hired this worker" };

export default function DealButton({ service, itemType, itemId, kind = "rent", ownerId = "", ownerName = "", sx }) {
    const { t } = useTranslation();
    const user = useSelector((state) => state.auth?.user ?? state.loginForm?.user ?? null);
    const myId = String(user?._id || user?.id || user?.userId || "");
    const [deal, setDeal] = useState(undefined);
    const [asking, setAsking] = useState(false);
    const [note, setNote] = useState("");
    const [rating, setRating] = useState(false);
    const [rated, setRated] = useState(false);
    const [error, setError] = useState("");
    const [criteria, setCriteria] = useState([]);
    const hidden = !user || !itemId || (ownerId && String(ownerId) === myId);

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/deals/item", { params: { service, itemType, itemId } });
            setDeal(data.deal);
            setRated(Boolean(data.deal?.rated));
        } catch {
            setDeal(null);
        }
    }, [service, itemType, itemId]);

    useEffect(() => {
        if (hidden) return;
        (async () => {
            await load();
        })();
    }, [hidden, load]);

    if (hidden || deal === undefined) return null;

    const declare = async () => {
        try {
            setError("");
            const { data } = await axiosInstance.post("/deals", { service, itemType, itemId, kind, note });
            setDeal(data.deal);
            setAsking(false);
        } catch (requestError) {
            if (requestError.response?.data?.deal) setDeal(requestError.response.data.deal);
            setError(requestError.response?.data?.message || t("reviews.actionFailed", "Something went wrong. Please try again."));
        }
    };
    const openRating = async () => {
        if (!criteria.length) {
            try {
                const { data } = await axiosInstance.get(`/reviews/${service}/to-review`);
                setCriteria(data.criteria || []);
            } catch {
                setCriteria([]);
            }
        }
        setRating(true);
    };
    const rate = async (body) => {
        await axiosInstance.post(`/reviews/${service}/deals/deal/${deal.id}`, body);
        setRating(false);
        setRated(true);
    };

    const action = t(`reviews.deal.action.${deal?.kind || kind}`, ACTION_TEXT[deal?.kind || kind] || ACTION_TEXT.rent);

    return (
        <Paper variant="outlined" sx={{ p: 1.75, borderRadius: "14px", ...sx }}>
            {!deal || deal.status === "cancelled" ? (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }}>{t("reviews.deal.title", "Made a deal here?")}</Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("reviews.deal.hint", "Tell us: once the owner confirms, you can both leave a verified review.")}
                        </Typography>
                    </Box>
                    <Button variant="outlined" startIcon={<HandshakeOutlinedIcon />} onClick={() => setAsking(true)} sx={{ flexShrink: 0, textTransform: "none", fontWeight: 700 }}>
                        {action}
                    </Button>
                </Stack>
            ) : deal.status === "pending" ? (
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <HandshakeOutlinedIcon color="warning" />
                    <Typography sx={{ fontWeight: 700, flex: 1, minWidth: 180 }}>{t("reviews.deal.pending", "Waiting for {{name}} to confirm your deal.", { name: ownerName || t("reviews.deal.owner", "the owner") })}</Typography>
                    <Button size="small" color="inherit" onClick={async () => { await axiosInstance.delete(`/deals/${deal.id}`); await load(); }}>
                        {t("reviews.toReview.withdraw", "Remove")}
                    </Button>
                </Stack>
            ) : deal.status === "declined" ? (
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Chip size="small" color="error" label={t("reviews.toReview.declined", "Not confirmed")} />
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("reviews.deal.declined", "The owner did not confirm this deal.")}</Typography>
                </Stack>
            ) : (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <VerifiedRoundedIcon color="success" />
                        <Typography sx={{ fontWeight: 700 }}>{rated ? t("reviews.deal.rated", "Thank you for your review!") : t("reviews.deal.confirmed", "Deal confirmed. How was it?")}</Typography>
                    </Stack>
                    {!rated && (
                        <Button variant="contained" startIcon={<StarOutlineRoundedIcon />} onClick={openRating} sx={{ flexShrink: 0 }}>
                            {t("reviews.rateNow", "Rate")}
                        </Button>
                    )}
                </Stack>
            )}
            {error && <Alert severity="warning" sx={{ mt: 1 }}>{error}</Alert>}

            <Dialog open={asking} onClose={() => setAsking(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>{action}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                        {t("reviews.deal.askText", "{{name}} will be asked to confirm. Then you can rate each other, and your review shows as verified.", { name: ownerName || t("reviews.deal.ownerCap", "The owner") })}
                    </Typography>
                    <TextField
                        fullWidth
                        size="small"
                        label={t("reviews.deal.note", "A note for the owner (optional)")}
                        placeholder={t("reviews.deal.notePlaceholder", "e.g. Rented in March for 2 weeks")}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        slotProps={{ htmlInput: { maxLength: 300 } }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setAsking(false)}>{t("reviews.cancel", "Cancel")}</Button>
                    <Button variant="contained" onClick={declare}>
                        {t("reviews.deal.send", "Send")}
                    </Button>
                </DialogActions>
            </Dialog>

            {rating && (
                <WriteReviewDialog
                    open
                    kind="deal"
                    role="provider"
                    criteria={criteria}
                    person={{ firstName: ownerName }}
                    subject={{ type: deal.kind, title: deal.title }}
                    onClose={() => setRating(false)}
                    onSubmit={rate}
                />
            )}
        </Paper>
    );
}

