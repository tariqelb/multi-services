// src/Apps/DailyWorker/Saved/SaveWorkerButton.jsx
// Bookmark on a worker's card or page: save the profile for later (or remove it).
//   <SaveWorkerButton workerId={worker.id} />            round icon (cards)
//   <SaveWorkerButton workerId={worker.id} variant="button" />  button with text (profile page)

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, IconButton, Tooltip } from "@mui/material";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";

import { setWorkerSaved, useIsWorkerSaved } from "./savedWorkersStore";

export default function SaveWorkerButton({ workerId, variant = "icon", size = "medium", sx, onChange }) {
    const { t } = useTranslation();
    const saved = useIsWorkerSaved(workerId);
    const [busy, setBusy] = useState(false);

    const toggle = async (event) => {
        event.stopPropagation();
        event.preventDefault();
        try {
            setBusy(true);
            await setWorkerSaved(workerId, !saved);
            onChange?.(!saved);
        } catch {
            /* the store put it back */
        } finally {
            setBusy(false);
        }
    };

    const label = saved ? t("workersApp.saved.remove", "Remove from saved profiles") : t("workersApp.saved.add", "Save this profile");
    const icon = saved ? <BookmarkRoundedIcon sx={{ color: "#0D9488" }} /> : <BookmarkBorderRoundedIcon />;

    if (variant === "button") {
        return (
            <Button variant={saved ? "contained" : "outlined"} color={saved ? "success" : "inherit"} startIcon={saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />} onClick={toggle} disabled={busy} sx={{ textTransform: "none", fontWeight: 700, ...sx }}>
                {saved ? t("workersApp.saved.savedShort", "Saved") : t("workersApp.saved.add", "Save this profile")}
            </Button>
        );
    }

    // A span, not a <button>: on cards it sits inside the card's own button.
    return (
        <Tooltip title={label}>
            <IconButton
                component="span"
                size={size}
                onClick={toggle}
                onMouseDown={(event) => event.stopPropagation()}
                disabled={busy}
                aria-label={label}
                aria-pressed={saved}
                sx={{ bgcolor: "rgba(255,255,255,.94)", boxShadow: 1, "&:hover": { bgcolor: "background.paper" }, ...sx }}
            >
                {icon}
            </IconButton>
        </Tooltip>
    );
}
