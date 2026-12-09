// src/Apps/Restaurants/Components/DishCard.jsx
// A dish: photo, name, description, price (sizes), "Sold out". With
// "restaurant" (dish search): the restaurant it comes from, open now.

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import RestaurantMenuRoundedIcon from "@mui/icons-material/RestaurantMenuRounded";

import getImageUrl from "../../../utils/getImageUrl";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import RestaurantLogo from "./RestaurantLogo";
import { COLOR, SOFT, cityName, dishPrice, langOf, money } from "../restaurantFormat";

export default function DishCard({ dish, restaurant = null }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const soldOut = dish.available === false;
    return (
        <Paper
            variant="outlined"
            onClick={restaurant ? () => navigate(`/restaurants/${restaurant.id}?tab=menu`) : undefined}
            sx={{ p: 1.25, borderRadius: "14px", display: "flex", gap: 1.5, cursor: restaurant ? "pointer" : "default", opacity: soldOut ? 0.6 : 1, "&:hover": restaurant ? { boxShadow: "0 6px 18px rgba(15,23,42,.08)" } : undefined }}
        >
            <Box sx={{ width: { xs: 76, sm: 88 }, height: { xs: 76, sm: 88 }, borderRadius: "12px", flexShrink: 0, bgcolor: SOFT, display: "grid", placeItems: "center", overflow: "hidden" }}>
                {dish.photo?.path ? <Box component="img" src={getImageUrl(dish.photo.path)} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <RestaurantMenuRoundedIcon sx={{ color: COLOR, fontSize: 32 }} />}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" sx={{ justifyContent: "space-between", gap: 1, alignItems: "flex-start" }}>
                    <Typography sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>{dish.name}</Typography>
                    <Typography sx={{ fontWeight: 900, color: COLOR, whiteSpace: "nowrap" }}>{dishPrice(t, dish, lang)}</Typography>
                </Stack>
                {dish.description && (
                    <Typography variant="body2" sx={{ color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                        {dish.description}
                    </Typography>
                )}
                {dish.sizes?.length > 1 && (
                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
                        {dish.sizes.map((size) => `${size.name} ${money(t, size.price, lang)}`).join(" · ")}
                    </Typography>
                )}
                {soldOut && <Chip size="small" label={t("restaurantApp.menu.soldOut", "Sold out today")} sx={{ mt: 0.5, fontWeight: 700 }} />}
                {restaurant && (
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 0.75 }}>
                        <RestaurantLogo restaurant={restaurant} size={24} sx={{ border: 0, boxShadow: "none", borderRadius: "6px" }} />
                        <Typography variant="caption" sx={{ fontWeight: 700 }} noWrap>{restaurant.name}</Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap>{cityName(restaurant.city, lang)}</Typography>
                        <OpenNowChip open={restaurant.openNow} />
                    </Stack>
                )}
            </Box>
        </Paper>
    );
}
