// src/Apps/Companies/Components/OpenNowChip.jsx
// "Open now" / "Closed now" (nothing when the company gives no hours).

import { useTranslation } from "react-i18next";
import { Chip } from "@mui/material";

export default function OpenNowChip({ open, size = "small" }) {
    const { t } = useTranslation();
    if (open === null || open === undefined) return null;
    return open ? (
        <Chip size={size} label={t("companyApp.hours.openNow", "Open now")} sx={{ bgcolor: "#DCFCE7", color: "#15803D", fontWeight: 700 }} />
    ) : (
        <Chip size={size} label={t("companyApp.hours.closedNow", "Closed now")} sx={{ bgcolor: "#F1F5F9", color: "#475569", fontWeight: 700 }} />
    );
}
