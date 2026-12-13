// src/Apps/Restaurants/Components/SaveRestaurantButton.jsx
// Bookmark of a restaurant: "icon" on cards (a span: cards are buttons),
// "button" on the restaurant page.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, IconButton, Tooltip } from "@mui/material";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";

import { setRestaurantSaved, useIsRestaurantSaved } from "./savedRestaurantsStore";
import { COLOR, filledSx, outlinedSx } from "../restaurantFormat";

export default function SaveRestaurantButton({ restaurantId, variant = "icon", onChange, sx }) {
    const { t } = useTranslation();
    const saved = useIsRestaurantSaved(restaurantId);
    const [busy, setBusy] = useState(false);
    const label = saved ? t("restaurantApp.saved.remove", "Remove from saved") : t("restaurantApp.saved.add", "Save for later");

    const toggle = async (event) => {
        event.stopPropagation();
        event.preventDefault();
        try {
            setBusy(true);
            await setRestaurantSaved(restaurantId, !saved);
            onChange?.(!saved);
        } catch {
            /* rolled back in the store */
        } finally {
            setBusy(false);
        }
    };

    if (variant === "button") {
        return (
            <Button variant={saved ? "contained" : "outlined"} startIcon={saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />} onClick={toggle} disabled={busy} sx={{ ...(saved ? filledSx : outlinedSx), ...sx }}>
                {saved ? t("restaurantApp.saved.savedShort", "Saved") : t("restaurantApp.saved.add", "Save for later")}
            </Button>
        );
    }
    return (
        <Tooltip title={label}>
            <IconButton component="span" size="small" aria-label={label} onClick={toggle} disabled={busy} sx={{ bgcolor: "rgba(255,255,255,.94)", boxShadow: "0 2px 6px rgba(15,23,42,.18)", "&:hover": { bgcolor: "background.paper" }, ...sx }}>
                {saved ? <BookmarkRoundedIcon sx={{ color: COLOR }} /> : <BookmarkBorderRoundedIcon />}
            </IconButton>
        </Tooltip>
    );
}
