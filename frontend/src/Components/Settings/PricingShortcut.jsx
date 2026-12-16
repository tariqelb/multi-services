// On the requests pages (taxi "Ride requests", delivery "Requests for me"):
// my prices in one line and a button to Settings → My services, where they
// are set with explanations. Without prices: says what they are for.
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import PaymentsRoundedIcon from "@mui/icons-material/PaymentsRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";

export default function PricingShortcut({ isSet, summary, anchor, sx }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2 }, borderRadius: "16px", borderColor: isSet ? "divider" : "warning.main", ...sx }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start", minWidth: 0 }}>
                    <Box sx={{ width: 38, height: 38, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: "action.hover", color: isSet ? "success.main" : "warning.main" }}>
                        <PaymentsRoundedIcon />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }}>
                            {isSet ? t("pricingShortcut.onTitle", "Suggested prices are on") : t("pricingShortcut.offTitle", "Get a suggested price on every request")}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {isSet
                                ? t("pricingShortcut.onText", "Your prices: {{summary}}. Each request comes with your price already filled in; you can change it before sending.", { summary })
                                : t("pricingShortcut.offText", "Set your prices once (price per km, minimum, extras...). Then each request comes with a suggested price already in your price field: you send it or change it.")}
                        </Typography>
                    </Box>
                </Stack>
                <Button
                    variant={isSet ? "outlined" : "contained"}
                    startIcon={<TuneRoundedIcon />}
                    onClick={() => navigate(`/setting?tab=services#${anchor}`)}
                    sx={{ flexShrink: 0, textTransform: "none", fontWeight: 700 }}
                >
                    {isSet ? t("pricingShortcut.change", "Change my prices") : t("pricingShortcut.set", "Set my prices")}
                </Button>
            </Stack>
        </Paper>
    );
}
