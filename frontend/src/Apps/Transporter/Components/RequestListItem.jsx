// src/Apps/Transporter/Components/RequestListItem.jsx
// One request in a list (my requests, board, my jobs): route, when, what,
// status, prices. Click: the request page.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";

import { cityName, formatDateTime, kg, langOf, money, requestStatusLabel, serviceLabel, toneOf } from "../transporterFormat";

export default function RequestListItem({ request, onClick, extra = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const color = toneOf(request);
    const offers = request.offersCount ?? null;
    return (
        <Card variant="outlined" sx={{ borderRadius: 3, borderInlineStart: `4px solid ${color}` }}>
            <CardActionArea onClick={onClick} sx={{ p: 1.75 }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>
                            {cityName(request.pickup?.city, lang)} → {cityName(request.destination?.city, lang)}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
                            {[serviceLabel(t, request.category), request.weightKg ? `≈ ${kg(t, request.weightKg, lang)}` : "", request.when === "scheduled" && request.scheduledAt ? formatDateTime(request.scheduledAt, lang) : t("transporterApp.request.asap", "As soon as possible")]
                                .filter(Boolean)
                                .join(" · ")}
                        </Typography>
                        {request.description && (
                            <Typography variant="caption" sx={{ color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                                {request.description}
                            </Typography>
                        )}
                    </Box>
                    <Stack spacing={0.5} sx={{ alignItems: { xs: "flex-start", sm: "flex-end" }, flexShrink: 0 }}>
                        <Chip size="small" label={request.role === "transporter" && request.status === "open" ? request.myOffer ? t("transporterApp.board.priceSent", "Price sent: {{price}}", { price: money(t, request.myOffer.price, lang) }) : t("transporterApp.board.sendPrice", "Send a price") : requestStatusLabel(t, request)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                        {request.direct && <Chip size="small" color="secondary" variant="outlined" label={t("transporterApp.request.direct", "Asked to you")} />}
                        {offers !== null && request.status === "open" && (
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                {t("transporterApp.request.offersCount", "{{count}} prices", { count: offers })}
                                {request.lowestOffer ? ` · ${t("transporterApp.request.lowest", "from {{price}}", { price: money(t, request.lowestOffer, lang) })}` : ""}
                            </Typography>
                        )}
                        {request.price ? <Typography sx={{ fontWeight: 800 }}>{money(t, request.price, lang)}</Typography> : null}
                        {extra}
                    </Stack>
                </Stack>
            </CardActionArea>
        </Card>
    );
}
