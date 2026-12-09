// src/Apps/Companies/Components/SocialLinks.jsx
// The social media pages of a company, as round icon buttons.
// onContact("social"): told when one is clicked (the page counts it).

import { IconButton, Stack, Tooltip } from "@mui/material";
import FacebookIcon from "@mui/icons-material/Facebook";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import YouTubeIcon from "@mui/icons-material/YouTube";
import XIcon from "@mui/icons-material/X";
import MusicNoteRoundedIcon from "@mui/icons-material/MusicNoteRounded";

import { SOCIAL_NETWORKS } from "../companyFormat";

const ICONS = {
    facebook: { Icon: FacebookIcon, color: "#1877F2" },
    instagram: { Icon: InstagramIcon, color: "#E1306C" },
    tiktok: { Icon: MusicNoteRoundedIcon, color: "#111827" },
    linkedin: { Icon: LinkedInIcon, color: "#0A66C2" },
    youtube: { Icon: YouTubeIcon, color: "#FF0000" },
    x: { Icon: XIcon, color: "#111827" },
};

export default function SocialLinks({ socials = {}, size = "medium", onContact }) {
    const links = SOCIAL_NETWORKS.filter((item) => socials?.[item.value]);
    if (!links.length) return null;
    return (
        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
            {links.map(({ value, label }) => {
                const { Icon, color } = ICONS[value];
                return (
                    <Tooltip key={value} title={label}>
                        <IconButton
                            size={size}
                            component="a"
                            href={socials[value]}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            aria-label={label}
                            onClick={(event) => {
                                event.stopPropagation();
                                onContact?.("social");
                            }}
                            sx={{ color, border: "1px solid", borderColor: "divider", bgcolor: "background.paper", "&:hover": { bgcolor: `${color}14` } }}
                        >
                            <Icon fontSize={size === "small" ? "small" : "medium"} />
                        </IconButton>
                    </Tooltip>
                );
            })}
        </Stack>
    );
}
