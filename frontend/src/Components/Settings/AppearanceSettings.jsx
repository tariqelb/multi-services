// src/Components/Settings/AppearanceSettings.jsx
//
// Settings → Appearance: Light, Dark or Automatic (follows the phone /
// computer). Applies at once and is remembered on this device.

import { useTranslation } from "react-i18next";
import { Card, CardContent, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import BrightnessAutoOutlinedIcon from "@mui/icons-material/BrightnessAutoOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";

import { useColorMode } from "../../theme/colorMode";

export default function AppearanceSettings() {
    const { t } = useTranslation();
    const { setting, mode, setSetting } = useColorMode();

    const options = [
        { value: "system", icon: <BrightnessAutoOutlinedIcon fontSize="small" />, label: t("appearance.system", "Automatic") },
        { value: "light", icon: <LightModeOutlinedIcon fontSize="small" />, label: t("appearance.light", "Light") },
        { value: "dark", icon: <DarkModeOutlinedIcon fontSize="small" />, label: t("appearance.dark", "Dark") },
    ];

    return (
        <Card variant="outlined" sx={{ borderRadius: 3 }}>
            <CardContent>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 1 }}>
                    <PaletteOutlinedIcon color="primary" />
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {t("appearance.title", "Appearance")}
                    </Typography>
                </Stack>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                    {t("appearance.description", "Choose light or dark colors. Automatic follows the setting of your phone or computer.")}
                </Typography>
                <ToggleButtonGroup exclusive fullWidth value={setting} onChange={(_event, value) => value && setSetting(value)} aria-label={t("appearance.title", "Appearance")}>
                    {options.map((option) => (
                        <ToggleButton key={option.value} value={option.value} sx={{ gap: 1, py: 1.25 }}>
                            {option.icon}
                            {option.label}
                        </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                {setting === "system" && (
                    <Typography variant="caption" sx={{ display: "block", mt: 1.25, color: "text.secondary" }}>
                        {mode === "dark" ? t("appearance.nowDark", "Your device is in dark mode now.") : t("appearance.nowLight", "Your device is in light mode now.")}
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
}
