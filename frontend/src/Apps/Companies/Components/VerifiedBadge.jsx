// src/Apps/Companies/Components/VerifiedBadge.jsx
// "Verified business": its ICE / RC were checked by the team.

import { useTranslation } from "react-i18next";
import { Chip, Tooltip } from "@mui/material";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";

export default function VerifiedBadge({ size = "small", iconOnly = false }) {
    const { t } = useTranslation();
    const title = t("companyApp.verified.hint", "Its trade register (ICE / RC) was checked by our team.");
    if (iconOnly) {
        return (
            <Tooltip title={title}>
                <VerifiedRoundedIcon aria-label={t("companyApp.verified.label", "Verified business")} sx={{ color: "#2563EB", fontSize: size === "small" ? 18 : 24, verticalAlign: "middle" }} />
            </Tooltip>
        );
    }
    return (
        <Tooltip title={title}>
            <Chip size={size} icon={<VerifiedRoundedIcon />} label={t("companyApp.verified.label", "Verified business")} sx={{ bgcolor: "tint.DBEAFE", color: "tintText.1D4ED8", fontWeight: 700, "& .MuiChip-icon": { color: "tintText.1D4ED8" } }} />
        </Tooltip>
    );
}
