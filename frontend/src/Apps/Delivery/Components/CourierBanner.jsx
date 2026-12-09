// src/Apps/Delivery/Components/CourierBanner.jsx
// Banner of the Delivery man pages: same design as the other services, with
// the main actions (post a delivery, the map, become a delivery man).

import { Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import PostAddRoundedIcon from "@mui/icons-material/PostAddRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import TwoWheelerRoundedIcon from "@mui/icons-material/TwoWheelerRounded";

import { DeliveryRiderSvgIcon } from "../../../Components/ui/icons/DeliveryRiderIcon";

export default function CourierBanner() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const outlined = { color: "#fff", borderColor: "rgba(255,255,255,0.6)", fontWeight: 700, "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.08)" } };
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
                background: "radial-gradient(circle at 85% 20%, rgba(244,114,182,0.45) 0, rgba(244,114,182,0) 40%), linear-gradient(135deg, #1E1B4B 0%, #831843 55%, #BE185D 100%)",
            }}
        >
            <DeliveryRiderSvgIcon aria-hidden sx={{ position: "absolute", insetInlineEnd: { xs: -30, md: 30 }, bottom: { xs: -20, md: -30 }, fontSize: { xs: 190, md: 300 }, color: "rgba(244,114,182,0.18)" }} />
            <Box sx={{ position: "relative", zIndex: 2, maxWidth: 760 }}>
                <Chip
                    icon={<DeliveryRiderSvgIcon />}
                    label={t("deliveryApp.banner.badge", "Delivery man")}
                    size="small"
                    sx={{ mb: 1.5, color: "#fff", bgcolor: "rgba(255,255,255,0.16)", backdropFilter: "blur(6px)", fontWeight: 600, "& .MuiChip-icon": { color: "#F9A8D4" } }}
                />
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, lineHeight: 1.25, fontSize: { xs: "1.45rem", sm: "1.9rem", md: "2.3rem" } }}>
                    {t("deliveryApp.banner.title", "Deliveries and Errands in Your City, Fast")}
                </Typography>
                <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,0.86)", fontSize: { xs: "0.92rem", md: "1.02rem" } }}>
                    {t("deliveryApp.banner.description", "A parcel, a meal, groceries, the pharmacy or keys: a delivery man picks it up and brings it, or buys it for you. Find one near you or post your delivery and compare the prices.")}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} useFlexGap sx={{ mt: 2.5, flexWrap: "wrap" }}>
                    <Button variant="contained" size="large" startIcon={<PostAddRoundedIcon />} onClick={() => navigate("/delivery-man/request")} sx={{ bgcolor: "#F472B6", color: "#1E1B4B", fontWeight: 800, "&:hover": { bgcolor: "#EC4899" } }}>
                        {t("deliveryApp.banner.request", "Post a delivery")}
                    </Button>
                    <Button variant="outlined" size="large" startIcon={<TravelExploreRoundedIcon />} onClick={() => navigate("/delivery-man/map")} sx={outlined}>
                        {t("deliveryApp.banner.map", "Delivery men near me")}
                    </Button>
                    <Button variant="outlined" size="large" startIcon={<TwoWheelerRoundedIcon />} onClick={() => navigate("/delivery-man/publish")} sx={outlined}>
                        {t("deliveryApp.banner.publish", "I deliver: publish my profile")}
                    </Button>
                </Stack>
            </Box>
        </Box>
    );
}
