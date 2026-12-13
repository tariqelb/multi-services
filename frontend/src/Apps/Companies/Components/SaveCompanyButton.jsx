// src/Apps/Companies/Components/SaveCompanyButton.jsx
// Bookmark of a company: "icon" on cards (a span: cards are buttons),
// "button" on the company page.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, IconButton, Tooltip } from "@mui/material";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";

import { setCompanySaved, useIsCompanySaved } from "./savedCompaniesStore";

export default function SaveCompanyButton({ companyId, variant = "icon", onChange, sx }) {
    const { t } = useTranslation();
    const saved = useIsCompanySaved(companyId);
    const [busy, setBusy] = useState(false);
    const label = saved ? t("companyApp.saved.remove", "Remove from saved") : t("companyApp.saved.add", "Save for later");

    const toggle = async (event) => {
        event.stopPropagation();
        event.preventDefault();
        try {
            setBusy(true);
            await setCompanySaved(companyId, !saved);
            onChange?.(!saved);
        } catch {
            /* rolled back in the store */
        } finally {
            setBusy(false);
        }
    };

    if (variant === "button") {
        return (
            <Button variant={saved ? "contained" : "outlined"} color="secondary" startIcon={saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />} onClick={toggle} disabled={busy} sx={sx}>
                {saved ? t("companyApp.saved.savedShort", "Saved") : t("companyApp.saved.add", "Save for later")}
            </Button>
        );
    }
    return (
        <Tooltip title={label}>
            <IconButton component="span" size="small" aria-label={label} onClick={toggle} disabled={busy} sx={{ bgcolor: "rgba(255,255,255,.94)", boxShadow: "0 2px 6px rgba(15,23,42,.18)", "&:hover": { bgcolor: "background.paper" }, ...sx }}>
                {saved ? <BookmarkRoundedIcon sx={{ color: "#7C3AED" }} /> : <BookmarkBorderRoundedIcon />}
            </IconButton>
        </Tooltip>
    );
}
