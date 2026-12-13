// src/Apps/Companies/Components/QuoteListItem.jsx
// One quote request in a list (the client's requests, the company's board).

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";

import { categoryLabel, cityName, formatDate, langOf, money, quoteStatusLabel, quoteTone } from "../companyFormat";

export default function QuoteListItem({ request, showOffers = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const mine = request.myOffer;
    return (
        <Paper variant="outlined" onClick={() => navigate(`/services-companies/quotes/${request.id}`)} sx={{ p: 2, borderRadius: "14px", cursor: "pointer", borderInlineStart: `4px solid ${quoteTone(request.status)}`, "&:hover": { boxShadow: 3 } }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}>
                        <Chip size="small" sx={{ bgcolor: "tint.EDE9FE", color: "tintText.5B21B6", fontWeight: 700 }} label={categoryLabel(t, request.category)} />
                        <Chip size="small" sx={{ bgcolor: quoteTone(request.status), color: "#fff", fontWeight: 700 }} label={quoteStatusLabel(t, request)} />
                        {request.direct && request.role !== "client" && <Chip size="small" color="secondary" label={t("companyApp.board.direct", "Asked you directly")} />}
                    </Stack>
                    <Typography sx={{ fontWeight: 800 }} noWrap dir="auto">{request.title}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }} dir="auto">{request.description}</Typography>
                    <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 0.75, color: "text.secondary", flexWrap: "wrap" }}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <PlaceRoundedIcon sx={{ fontSize: 16 }} />
                            <Typography variant="caption">{cityName(request.city, lang)}</Typography>
                        </Stack>
                        <Typography variant="caption">{formatDate(request.createdAt, lang)}</Typography>
                        {request.budget != null && <Typography variant="caption" sx={{ fontWeight: 700 }}>{t("companyApp.quote.budgetShort", "Budget {{price}}", { price: money(t, request.budget, lang) })}</Typography>}
                    </Stack>
                </Box>
                <Box sx={{ textAlign: { sm: "end" }, flexShrink: 0 }}>
                    {showOffers && request.status === "open" && (
                        <>
                            <Typography sx={{ fontWeight: 900, fontSize: "1.3rem" }}>{request.offersCount || 0}</Typography>
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("companyApp.quote.offersShort", "quotes")}</Typography>
                            {request.lowestOffer != null && <Typography variant="caption" sx={{ display: "block", fontWeight: 700 }}>{t("companyApp.quote.lowest", "from {{price}}", { price: money(t, request.lowestOffer, lang) })}</Typography>}
                        </>
                    )}
                    {mine && <Chip size="small" color={mine.status === "accepted" ? "success" : mine.status === "pending" ? "info" : "default"} label={t(`companyApp.board.offer.${mine.status}`, { pending: "Quote sent", accepted: "Won", declined: "Declined", withdrawn: "Withdrawn", expired: "Closed" }[mine.status] || mine.status) + ` · ${money(t, mine.price, lang)}`} />}
                    {!mine && request.role === "company" && request.status === "open" && <Chip size="small" color="warning" label={t("companyApp.board.toAnswer", "To answer")} />}
                </Box>
            </Stack>
        </Paper>
    );
}
