// src/Apps/DailyWorker/List/WorkersBanner.jsx
// Banner of the Daily worker pages (same design as the real estate and
// vehicles banners): photo, dark gradient, badge, title and subtitle.

import { Box, Chip, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";

import fallbackImage from "../../../assets/workers/default-man.jpg";
import { workerPhoto } from "../workerPhotos";

export default function WorkersBanner({ badge, title, description }) {
    const { t } = useTranslation();
    const photo = workerPhoto("banner", { width: 1600, height: 640 });
    // The default worker picture stays underneath in case the photo does not load.
    const backgroundImage = photo ? `url(${photo}), url(${fallbackImage})` : `url(${fallbackImage})`;

    return (
        <Box
            component="section"
            sx={{
                position: "relative",
                width: "100%",
                minHeight: { xs: 220, sm: 280, md: 320 },
                backgroundImage,
                backgroundSize: "cover",
                backgroundPosition: "center",
                display: "flex",
                alignItems: "flex-end",
                px: { xs: 2, sm: 3, md: 4 },
                py: { xs: 3, md: 5 },
                overflow: "hidden",
                boxSizing: "border-box",
                "&::before": {
                    content: '""',
                    position: "absolute",
                    inset: 0,
                    background: "linear-gradient(180deg, rgba(15,23,42,0.15) 0%, rgba(15,23,42,0.55) 55%, rgba(15,23,42,0.82) 100%)",
                    zIndex: 1,
                },
            }}
        >
            <Box sx={{ position: "relative", zIndex: 2, maxWidth: 720, color: "#fff" }}>
                <Chip
                    icon={<EngineeringOutlinedIcon />}
                    label={badge || t("workersApp.banner.badge", "Daily worker")}
                    size="small"
                    sx={{
                        mb: 1.5,
                        color: "#fff",
                        bgcolor: "rgba(255,255,255,0.16)",
                        backdropFilter: "blur(6px)",
                        fontWeight: 600,
                        "& .MuiChip-icon": { color: "#fff" },
                    }}
                />
                <Typography
                    variant="h4"
                    component="h1"
                    sx={{
                        fontWeight: 800,
                        lineHeight: 1.25,
                        fontSize: { xs: "1.45rem", sm: "1.9rem", md: "2.3rem" },
                        textShadow: "0 2px 12px rgba(0,0,0,0.25)",
                    }}
                >
                    {title || t("workersApp.banner.title", "Find Trusted Workers and Artisans Across Morocco")}
                </Typography>
                <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,0.86)", fontSize: { xs: "0.92rem", md: "1.02rem" } }}>
                    {description ||
                        t("workersApp.banner.description", "Plumbers, electricians, painters, masons, cleaners and more: compare prices, availability and reviews, then call them directly.")}
                </Typography>
            </Box>
        </Box>
    );
}
