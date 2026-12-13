// src/Components/Business/BusinessLogo.jsx
// The logo of a business page, or its initials on a coloured square.

import { Avatar } from "@mui/material";

import getImageUrl from "../../utils/getImageUrl";

const initials = (name = "") =>
    String(name)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join("") || "?";

export default function BusinessLogo({ item, color = "#7C3AED", size = 48, sx }) {
    const logo = item?.logo?.path || item?.logo || "";
    return (
        <Avatar
            variant="rounded"
            src={logo ? getImageUrl(logo) : undefined}
            alt={item?.name || ""}
            sx={{ width: size, height: size, borderRadius: size > 60 ? "20px" : "12px", bgcolor: color, color: "#fff", fontWeight: 900, fontSize: size * 0.36, border: "2px solid var(--ms-FFFFFF)", boxShadow: "0 2px 8px rgba(15,23,42,.12)", "& img": { objectFit: "contain", bgcolor: "background.paper" }, ...sx }}
        >
            {initials(item?.name)}
        </Avatar>
    );
}
