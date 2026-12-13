// src/Apps/Delivery/Components/SaveCourierButton.jsx
// Bookmark of a courier: "icon" on cards (a span: cards are buttons),
// "button" on the courier page.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, IconButton, Tooltip } from "@mui/material";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";

import { setCourierSaved, useIsCourierSaved } from "./savedCouriersStore";

export default function SaveCourierButton({ courierId, variant = "icon", onChange, sx }) {
    const { t } = useTranslation();
    const saved = useIsCourierSaved(courierId);
    const [busy, setBusy] = useState(false);
    const label = saved ? t("deliveryApp.saved.remove", "Remove from saved") : t("deliveryApp.saved.add", "Save for later");

    const toggle = async (event) => {
        event.stopPropagation();
        event.preventDefault();
        try {
            setBusy(true);
            await setCourierSaved(courierId, !saved);
            onChange?.(!saved);
        } catch {
            /* rolled back in the store */
        } finally {
            setBusy(false);
        }
    };

    if (variant === "button") {
        return (
            <Button variant={saved ? "contained" : "outlined"} color="info" startIcon={saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />} onClick={toggle} disabled={busy} sx={sx}>
                {saved ? t("deliveryApp.saved.savedShort", "Saved") : t("deliveryApp.saved.add", "Save for later")}
            </Button>
        );
    }
    return (
        <Tooltip title={label}>
            <IconButton component="span" size="small" aria-label={label} onClick={toggle} disabled={busy} sx={{ bgcolor: "rgba(255,255,255,.94)", boxShadow: "0 2px 6px rgba(15,23,42,.18)", "&:hover": { bgcolor: "background.paper" }, ...sx }}>
                {saved ? <BookmarkRoundedIcon sx={{ color: "#0891B2" }} /> : <BookmarkBorderRoundedIcon />}
            </IconButton>
        </Tooltip>
    );
}
