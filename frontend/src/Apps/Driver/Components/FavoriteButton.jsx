// src/Apps/Driver/Components/FavoriteButton.jsx
// Heart: add a taxi driver to my favourites (or remove him).

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IconButton, Tooltip } from "@mui/material";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";

import axiosInstance from "../../../api/axiosInstance";

export default function FavoriteButton({ driverId, isFavorite = false, onChange, size = "medium", sx }) {
    const { t } = useTranslation();
    const [favorite, setFavorite] = useState(isFavorite);
    const [source, setSource] = useState(isFavorite);
    const [busy, setBusy] = useState(false);
    if (source !== isFavorite) {
        setSource(isFavorite);
        setFavorite(isFavorite);
    }

    const toggle = async (event) => {
        event.stopPropagation();
        event.preventDefault();
        const next = !favorite;
        try {
            setBusy(true);
            setFavorite(next);
            if (next) await axiosInstance.put(`/driver/favorites/${driverId}`);
            else await axiosInstance.delete(`/driver/favorites/${driverId}`);
            onChange?.(next);
        } catch {
            setFavorite(!next);
        } finally {
            setBusy(false);
        }
    };

    const label = favorite ? t("driverApp.favorites.remove", "Remove from my favourites") : t("driverApp.favorites.add", "Add to my favourites");
    return (
        <Tooltip title={label}>
            <IconButton
                size={size}
                onClick={toggle}
                onMouseDown={(event) => event.stopPropagation()}
                disabled={busy}
                aria-label={label}
                aria-pressed={favorite}
                sx={{ bgcolor: "rgba(255,255,255,.92)", "&:hover": { bgcolor: "background.paper" }, ...sx }}
            >
                {favorite ? <FavoriteRoundedIcon sx={{ color: "#E11D48" }} /> : <FavoriteBorderRoundedIcon />}
            </IconButton>
        </Tooltip>
    );
}
