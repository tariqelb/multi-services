// src/Apps/Driver/Components/DriverBanner.jsx
// Banner of the Driver (taxi) pages: same design as the other services,
// with the two main actions.

import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import LocalTaxiOutlinedIcon from "@mui/icons-material/LocalTaxiOutlined";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import ForkRightRoundedIcon from "@mui/icons-material/ForkRightRounded";

export default function DriverBanner() {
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
                background: "radial-gradient(circle at 85% 20%, rgba(250,204,21,0.45) 0, rgba(250,204,21,0) 40%), linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #854D0E 100%)",
            }}
        >
            {/* Big taxi drawing in the corner */}
            <LocalTaxiOutlinedIcon
                aria-hidden
                sx={{ position: "absolute", insetInlineEnd: { xs: -30, md: 30 }, bottom: { xs: -20, md: -30 }, fontSize: { xs: 190, md: 300 }, color: "rgba(250,204,21,0.18)" }}
            />
            <Box sx={{ position: "relative", zIndex: 2, maxWidth: 720 }}>
                <Chip
                    icon={<LocalTaxiOutlinedIcon />}
                    label={t("driverApp.banner.badge", "Taxi")}
                    size="small"
                    sx={{ mb: 1.5, color: "#fff", bgcolor: "rgba(255,255,255,0.16)", backdropFilter: "blur(6px)", fontWeight: 600, "& .MuiChip-icon": { color: "#FACC15" } }}
                />
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, lineHeight: 1.25, fontSize: { xs: "1.45rem", sm: "1.9rem", md: "2.3rem" } }}>
                    {t("driverApp.banner.title", "Ask for a Taxi, Taxi Drivers Send You Their Price")}
                </Typography>
                <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,0.86)", fontSize: { xs: "0.92rem", md: "1.02rem" } }}>
                    {t("driverApp.banner.description", "Say where you are and where you go: taxi drivers nearby answer with their price, you choose the one you want. Inside the city or from city to city.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ mt: 2.5 }}>
                    <Button
                        variant="contained"
                        size="large"
                        startIcon={<NearMeRoundedIcon />}
                        onClick={() => navigate("/driver/request")}
                        sx={{ bgcolor: "#FACC15", color: "#111827", fontWeight: 800, "&:hover": { bgcolor: "#EAB308" } }}
                    >
                        {t("driverApp.banner.ask", "Ask for a taxi")}
                    </Button>
                    <Button
                        variant="outlined"
                        size="large"
                        startIcon={<ForkRightRoundedIcon />}
                        onClick={() => navigate("/driver/trips")}
                        sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.6)", fontWeight: 700, "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" } }}
                    >
                        {t("driverApp.banner.trips", "Shared city to city trips")}
                    </Button>
                </Stack>
            </Box>
        </Box>
    );
}
