// src/Apps/Transporter/Components/TransporterBanner.jsx
// Banner of the Transporter pages: same design as the other services, with
// the main actions (post a request, publish my vehicle, return trips).

import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";

export default function TransporterBanner() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Box
            component="section"
            sx={{
                position: "relative",
                width: "100%",
                minHeight: { xs: 240, sm: 280, md: 320 },
                display: "flex",
                alignItems: "flex-end",
                px: { xs: 2, sm: 3, md: 4 },
                py: { xs: 3, md: 5 },
                overflow: "hidden",
                boxSizing: "border-box",
                color: "#fff",
                background: "radial-gradient(circle at 85% 20%, rgba(34,211,238,0.45) 0, rgba(34,211,238,0) 40%), linear-gradient(135deg, #0F172A 0%, #164E63 55%, #0E7490 100%)",
            }}
        >
            <LocalShippingOutlinedIcon aria-hidden sx={{ position: "absolute", insetInlineEnd: { xs: -30, md: 30 }, bottom: { xs: -20, md: -30 }, fontSize: { xs: 190, md: 300 }, color: "rgba(34,211,238,0.18)" }} />
            <Box sx={{ position: "relative", zIndex: 2, maxWidth: 720 }}>
                <Chip
                    icon={<LocalShippingOutlinedIcon />}
                    label={t("transporterApp.banner.badge", "Transporter")}
                    size="small"
                    sx={{ mb: 1.5, color: "#fff", bgcolor: "rgba(255,255,255,0.16)", backdropFilter: "blur(6px)", fontWeight: 600, "& .MuiChip-icon": { color: "#67E8F9" } }}
                />
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, lineHeight: 1.25, fontSize: { xs: "1.45rem", sm: "1.9rem", md: "2.3rem" } }}>
                    {t("transporterApp.banner.title", "Move Anything, Inside the City or to Another City")}
                </Typography>
                <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,0.86)", fontSize: { xs: "0.92rem", md: "1.02rem" } }}>
                    {t("transporterApp.banner.description", "A move, furniture, goods or materials: choose a transporter with the right vehicle, or post your request and transporters send you their price.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mt: 2.5 }}>
                    <Button variant="contained" size="large" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/transporter/request")} sx={{ bgcolor: "#22D3EE", color: "#0F172A", fontWeight: 800, "&:hover": { bgcolor: "#06B6D4" } }}>
                        {t("transporterApp.banner.request", "Post a transport request")}
                    </Button>
                    <Button
                        variant="outlined"
                        size="large"
                        startIcon={<AddBusinessRoundedIcon />}
                        onClick={() => navigate("/transporter/publish")}
                        sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.6)", fontWeight: 700, "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" } }}
                    >
                        {t("transporterApp.banner.publish", "I have a vehicle: publish my profile")}
                    </Button>
                    <Button
                        variant="outlined"
                        size="large"
                        startIcon={<SwapHorizRoundedIcon />}
                        onClick={() => navigate("/transporter/trips")}
                        sx={{ color: "#FDE68A", borderColor: "rgba(253,230,138,0.7)", fontWeight: 700, "&:hover": { borderColor: "tint.FDE68A", bgcolor: "rgba(253,230,138,0.08)" } }}
                    >
                        {t("transporterApp.banner.trips", "Return trips: trucks with free space")}
                    </Button>
                </Stack>
            </Box>
        </Box>
    );
}
