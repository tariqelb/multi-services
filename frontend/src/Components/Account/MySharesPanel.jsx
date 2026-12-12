// src/Components/Account/MySharesPanel.jsx
//
// My account > Sharing: how my listings and pages are shared (Share button)
// and how many people opened the shared links. API: GET /api/s/mine
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Card, CardContent, CircularProgress, Divider, Stack, Typography } from "@mui/material";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import AdsClickRoundedIcon from "@mui/icons-material/AdsClickRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";

const Count = ({ icon, value, label, color }) => (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color }}>
        {icon}
        <Typography variant="body2" sx={{ fontWeight: 800 }}>{value}</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>{label}</Typography>
    </Stack>
);

export default function MySharesPanel({ data, error }) {
    const { t } = useTranslation();
    const navigate = useNavigate();

    if (error) return <Alert severity="error">{error}</Alert>;
    if (!data) {
        return (
            <Stack sx={{ alignItems: "center", py: 4 }}>
                <CircularProgress />
            </Stack>
        );
    }

    const items = data.items || [];

    return (
        <Stack spacing={2}>
            <Alert severity="info" icon={<IosShareRoundedIcon />}>
                {t("share.mine.hint", "Use the Share button on your listings and pages to send them on WhatsApp, Facebook or Telegram. Each person who opens the link is counted here.")}
            </Alert>
            <Card variant="outlined" sx={{ borderRadius: 3 }}>
                <CardContent>
                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>
                        {t("share.mine.title", "My shared pages")}
                    </Typography>
                    {items.length === 0 ? (
                        <Typography sx={{ color: "text.secondary", py: 2 }}>{t("share.mine.empty", "None of your listings or pages has been shared yet.")}</Typography>
                    ) : (
                        <Stack divider={<Divider flexItem />}>
                            {items.map((item) => (
                                <Box
                                    key={`${item.type}-${item.itemId}`}
                                    onClick={item.path ? () => navigate(item.path) : undefined}
                                    sx={{ display: "flex", alignItems: "center", gap: 2, py: 1.5, cursor: item.path ? "pointer" : "default", "&:hover": item.path ? { bgcolor: "action.hover" } : {}, borderRadius: 1, px: 1 }}
                                >
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Typography sx={{ fontWeight: 700 }} noWrap>
                                            {item.title || t("share.unavailable", "No longer visible")}
                                        </Typography>
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                            {t(`share.types.${item.type}`, item.type)}
                                        </Typography>
                                    </Box>
                                    <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.25, sm: 2 }}>
                                        <Count icon={<IosShareRoundedIcon fontSize="small" />} value={item.shares} label={t("share.mine.shares", "shares")} color="#7C3AED" />
                                        <Count icon={<AdsClickRoundedIcon fontSize="small" />} value={item.opens} label={t("share.mine.opens", "visits")} color="#16A34A" />
                                    </Stack>
                                    {item.path && <ChevronRightRoundedIcon sx={{ color: "text.disabled", transform: (theme) => (theme.direction === "rtl" ? "scaleX(-1)" : "none") }} />}
                                </Box>
                            ))}
                        </Stack>
                    )}
                </CardContent>
            </Card>
        </Stack>
    );
}
