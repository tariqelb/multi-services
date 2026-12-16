// "How to fill in my prices": numbered steps with an example, at the top of
// the price cards (taxi driver, delivery man). Open by default when no price
// is set yet. Texts: translation.json pricingGuide.<kind>.*
import { useState } from "react";
import { Box, ButtonBase, Collapse, Stack, Typography } from "@mui/material";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import { useTranslation } from "react-i18next";

export default function PricingGuide({ kind, steps, defaultOpen = false }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(defaultOpen);
    const key = (part) => `pricingGuide.${kind}.${part}`;

    return (
        <Box sx={{ mb: 2, borderRadius: 2, border: "1px solid", borderColor: "divider", overflow: "hidden" }}>
            <ButtonBase
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                sx={{ width: "100%", justifyContent: "flex-start", gap: 1, px: 1.5, py: 1.25, fontWeight: 700, color: "primary.main", bgcolor: "action.hover" }}
            >
                <MenuBookRoundedIcon fontSize="small" />
                <Box component="span" sx={{ flex: 1, textAlign: "start" }}>{t("pricingGuide.toggle", "How to fill in my prices")}</Box>
                <ExpandMoreRoundedIcon fontSize="small" sx={{ transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
            </ButtonBase>
            <Collapse in={open}>
                <Stack spacing={1.25} sx={{ p: 1.5 }}>
                    {steps.map((step, index) => (
                        <Stack key={step} direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
                            <Box sx={{ width: 24, height: 24, borderRadius: "50%", bgcolor: "primary.main", color: "primary.contrastText", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, flexShrink: 0 }}>
                                {index + 1}
                            </Box>
                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>{t(key(`${step}.title`))}</Typography>
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>{t(key(`${step}.text`))}</Typography>
                            </Box>
                        </Stack>
                    ))}
                    <Box sx={{ p: 1.25, borderRadius: 1.5, bgcolor: "action.hover" }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{t("pricingGuide.exampleTitle", "Example")}</Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>{t(key("example"))}</Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{t(key("note"))}</Typography>
                </Stack>
            </Collapse>
        </Box>
    );
}
