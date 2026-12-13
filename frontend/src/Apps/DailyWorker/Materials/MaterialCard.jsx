// src/Apps/DailyWorker/Materials/MaterialCard.jsx
// One material in the market (and in "My material"): photo, condition,
// sale / rent prices, city, delivery.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";

import getImageUrl from "../../../utils/getImageUrl";
import { cityName } from "../workerFormat";
import { CONDITION_COLORS, STATUS_COLORS, categoryLabel, conditionLabel, deliveryText, langOf, rentPriceText, salePriceText, statusLabel } from "./materialFormat";

export default function MaterialCard({ material, options, onClick, footer, showStatus = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const image = getImageUrl(material.images?.[0]?.path);
    const sale = salePriceText(t, material, lang);
    const rent = rentPriceText(t, material, lang);
    const inactive = ["sold", "hidden"].includes(material.status);

    return (
        <Card
            elevation={0}
            sx={{
                height: "100%",
                borderRadius: 4,
                overflow: "hidden",
                border: "1px solid",
                borderColor: "divider",
                display: "flex",
                flexDirection: "column",
                transition: "box-shadow .2s, transform .2s",
                "&:hover": { boxShadow: "0 14px 34px rgba(15, 23, 42, 0.10)", transform: "translateY(-2px)" },
            }}
        >
            <CardActionArea onClick={onClick} sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                <Box sx={{ position: "relative", aspectRatio: "4 / 3", bgcolor: "neutral.200", flexShrink: 0 }}>
                    {image ? (
                        <Box component="img" src={image} alt={material.title} loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block", opacity: inactive ? 0.55 : 1 }} />
                    ) : (
                        <Stack sx={{ height: "100%", alignItems: "center", justifyContent: "center", color: "neutral.400" }}>
                            <HandymanOutlinedIcon sx={{ fontSize: 56 }} />
                        </Stack>
                    )}
                    <Stack direction="row" spacing={0.75} sx={{ position: "absolute", top: 12, insetInlineStart: 12 }}>
                        {material.forSale?.enabled && <Chip size="small" label={t("workersApp.materials.forSale", "For sale")} sx={{ fontWeight: 700, bgcolor: "#2563EB", color: "#fff" }} />}
                        {material.forRent?.enabled && <Chip size="small" label={t("workersApp.materials.forRent", "For rent")} sx={{ fontWeight: 700, bgcolor: "#7C3AED", color: "#fff" }} />}
                    </Stack>
                    {(showStatus || material.status !== "available") && (
                        <Chip
                            size="small"
                            color={STATUS_COLORS[material.status]}
                            label={statusLabel(t, material.status)}
                            sx={{ position: "absolute", top: 12, insetInlineEnd: 12, fontWeight: 700, ...(STATUS_COLORS[material.status] === "default" && { bgcolor: "rgba(255,255,255,.92)" }) }}
                        />
                    )}
                    <Chip
                        size="small"
                        label={conditionLabel(t, material.condition)}
                        sx={{ position: "absolute", bottom: 12, insetInlineStart: 12, fontWeight: 700, bgcolor: "rgba(255,255,255,.94)", color: CONDITION_COLORS[material.condition] }}
                    />
                </Box>

                <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 700 }} noWrap component="div">
                            {categoryLabel(options, material, lang, t)}
                        </Typography>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: "2.6em" }}>
                            {material.title}
                        </Typography>
                    </Box>

                    <Stack spacing={0.25}>
                        {sale && (
                            <Typography sx={{ fontWeight: 800, color: "tintText.1D4ED8" }}>
                                {sale}
                                {material.forSale.negotiable && (
                                    <Typography component="span" variant="caption" sx={{ color: "text.secondary", fontWeight: 600, marginInlineStart: 0.75 }}>
                                        {t("workersApp.materials.negotiable", "negotiable")}
                                    </Typography>
                                )}
                            </Typography>
                        )}
                        {rent && <Typography sx={{ fontWeight: 800, color: "tintText.6D28D9" }}>{rent}</Typography>}
                    </Stack>

                    <Stack spacing={0.5} sx={{ color: "text.secondary", mt: "auto" }}>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
                            <PlaceOutlinedIcon sx={{ fontSize: 18 }} />
                            <Typography variant="body2" noWrap>
                                {[material.neighborhood, cityName(material.city, lang)].filter(Boolean).join(", ")}
                            </Typography>
                        </Stack>
                        <Stack direction="row" useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.5 }}>
                            <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                <LocalShippingOutlinedIcon sx={{ fontSize: 18 }} />
                                <Typography variant="body2">{deliveryText(t, material.delivery, lang)}</Typography>
                            </Stack>
                            {material.quantity > 1 && (
                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                    <Inventory2OutlinedIcon sx={{ fontSize: 18 }} />
                                    <Typography variant="body2">{t("workersApp.materials.quantity", "{{count}} available", { count: material.quantity })}</Typography>
                                </Stack>
                            )}
                        </Stack>
                    </Stack>
                </Box>
            </CardActionArea>
            {footer}
        </Card>
    );
}
