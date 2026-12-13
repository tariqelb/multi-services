// src/Apps/Transporter/Components/TransporterAvatar.jsx
// Round picture of a driver (or a client), with the "online" dot.

import { Avatar, Badge } from "@mui/material";

import getImageUrl from "../../../utils/getImageUrl";

export default function TransporterAvatar({ person, size = 48, online = false }) {
    const name = person?.name || [person?.firstName, person?.lastName].filter(Boolean).join(" ");
    const avatar = (
        <Avatar src={person?.profileImage ? getImageUrl(person.profileImage) : undefined} alt={name} sx={{ width: size, height: size, bgcolor: "#0891B2", color: "#fff", fontWeight: 800 }}>
            {String(name || "?").charAt(0).toUpperCase()}
        </Avatar>
    );
    if (!online) return avatar;
    return (
        <Badge
            overlap="circular"
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            variant="dot"
            sx={{ "& .MuiBadge-dot": { bgcolor: "#22C55E", width: size / 4, height: size / 4, borderRadius: "50%", border: "2px solid var(--ms-FFFFFF)" } }}
        >
            {avatar}
        </Badge>
    );
}
