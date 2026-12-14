// "What do these settings do?" — a small dropdown at the bottom of a settings
// card. For each setting it says what happens when it is ON and when it is OFF.
// Texts live in translation.json under settingsHelp.<section>.<item>.{name,on,off}.
import { useState } from "react";
import { Box, ButtonBase, Collapse, Stack, Typography } from "@mui/material";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import { useTranslation } from "react-i18next";

export default function SettingHelp({ section, items, sx }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const key = (item, part) => `settingsHelp.${section}.${item}.${part}`;

    return (
        <Box sx={{ mt: 2, borderTop: "1px solid", borderColor: "divider", pt: 1, ...sx }}>
            <ButtonBase
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                sx={{ borderRadius: 2, px: 1, py: 0.75, gap: 1, color: "primary.main", fontWeight: 700, fontSize: "0.875rem" }}
            >
                <HelpOutlineRoundedIcon fontSize="small" />
                {t("settingsHelp.toggle", "What do these settings do?")}
                <ExpandMoreRoundedIcon fontSize="small" sx={{ transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
            </ButtonBase>

            <Collapse in={open} unmountOnExit>
                <Stack spacing={1.25} sx={{ mt: 1, px: 1, pb: 0.5 }}>
                    {items.map((item) => (
                        <Box key={item} sx={{ p: 1.5, borderRadius: 2, bgcolor: "action.hover" }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                                {t(key(item, "name"))}
                            </Typography>
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                <Box component="span" sx={{ color: "success.main", fontWeight: 700 }}>{t("settingsHelp.on", "On")}: </Box>
                                {t(key(item, "on"))}
                            </Typography>
                            <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.25 }}>
                                <Box component="span" sx={{ color: "text.primary", fontWeight: 700 }}>{t("settingsHelp.off", "Off")}: </Box>
                                {t(key(item, "off"))}
                            </Typography>
                        </Box>
                    ))}
                </Stack>
            </Collapse>
        </Box>
    );
}
