// src/Apps/Restaurants/Components/RestaurantCard.jsx
// A restaurant in the directory: cover, logo, name, kind, cuisines, city,
// rating, open now, eat in / takeaway / delivery, average price.

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";

import getImageUrl from "../../../utils/getImageUrl";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import RestaurantLogo from "./RestaurantLogo";
import RatingLine from "./RatingLine";
import ModeChips from "./ModeChips";
import SaveRestaurantButton from "./SaveRestaurantButton";
import { COLOR, cityName, cuisineLabel, kindLabel, langOf, money } from "../restaurantFormat";

export default function RestaurantCard({ restaurant }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const cover = restaurant.cover?.path;

    return (
        <Card variant="outlined" sx={{ borderRadius: "18px", height: "100%", transition: "box-shadow .2s, transform .2s", "&:hover": { boxShadow: "0 12px 28px rgba(15,23,42,.10)", transform: "translateY(-2px)" } }}>
            <CardActionArea onClick={() => navigate(`/restaurants/${restaurant.id}`)} sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                <Box sx={{ position: "relative", height: 110, background: cover ? `center / cover no-repeat url(${getImageUrl(cover)})` : `linear-gradient(135deg, #7F1D1D, ${COLOR} 60%, #FB923C)` }}>
                    <Box sx={{ position: "absolute", top: 8, insetInlineEnd: 8 }}>
                        <SaveRestaurantButton restaurantId={restaurant.id} />
                    </Box>
                    <Box sx={{ position: "absolute", top: 8, insetInlineStart: 8 }}>
                        <OpenNowChip open={restaurant.openNow} />
                    </Box>
                    <Box sx={{ position: "absolute", bottom: -26, insetInlineStart: 14 }}>
                        <RestaurantLogo restaurant={restaurant} size={56} />
                    </Box>
                </Box>
                <Box sx={{ p: 2, pt: 4, flex: 1, display: "flex", flexDirection: "column", gap: 0.75 }}>
                    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 1 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: "1.02rem", minWidth: 0 }} noWrap>{restaurant.name}</Typography>
                        <RatingLine rating={restaurant.rating} />
                    </Stack>
                    <Typography variant="body2" sx={{ color: COLOR, fontWeight: 700 }} noWrap>
                        {[kindLabel(t, restaurant.kind), ...(restaurant.cuisines || []).slice(0, 3).map((item) => cuisineLabel(t, item))].join(" · ")}
                    </Typography>
                    {restaurant.tagline && (
                        <Typography variant="body2" sx={{ color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                            {restaurant.tagline}
                        </Typography>
                    )}
                    <Box sx={{ flex: 1 }} />
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
                        <PlaceRoundedIcon sx={{ fontSize: 16 }} />
                        <Typography variant="caption" noWrap>{[restaurant.address, cityName(restaurant.city, lang)].filter(Boolean).join(", ")}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                        <ModeChips services={restaurant.services} />
                        {restaurant.avgPrice != null && <Chip size="small" label={t("restaurantApp.card.avgPrice", "~{{price}} / person", { price: money(t, restaurant.avgPrice, lang) })} sx={{ fontWeight: 700, bgcolor: "tint.FEF3C7", color: "tintText.92400E" }} />}
                    </Stack>
                </Box>
            </CardActionArea>
        </Card>
    );
}
