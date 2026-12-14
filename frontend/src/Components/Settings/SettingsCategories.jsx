// Settings page categories: one tab per kind of setting, so the page is not
// one long list. ?tab=<id> opens a tab; old links with a #anchor still work.
import { Box, Tab, Tabs, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { SETTINGS_CATEGORIES } from "./settingsCategoryList";

export function SettingsTabs({ value, onChange }) {
    const { t } = useTranslation();
    return (
        <Box
            sx={{
                mb: 3,
                borderBottom: "1px solid",
                borderColor: "divider",
            }}
        >
            <Tabs
                value={value}
                onChange={(_, next) => onChange(next)}
                variant="scrollable"
                scrollButtons="auto"
                allowScrollButtonsMobile
                aria-label={t("settings.title", "Settings")}
            >
                {SETTINGS_CATEGORIES.map(({ id, icon: Icon, label }) => (
                    <Tab
                        key={id}
                        value={id}
                        icon={<Icon fontSize="small" />}
                        iconPosition="start"
                        label={t(`settingsCategories.${id}.label`, label)}
                        sx={{ textTransform: "none", fontWeight: 700, minHeight: 52 }}
                    />
                ))}
            </Tabs>
        </Box>
    );
}

export function CategoryHeader({ id }) {
    const { t } = useTranslation();
    const category = SETTINGS_CATEGORIES.find((item) => item.id === id) || SETTINGS_CATEGORIES[0];
    return (
        <Box sx={{ mb: 2.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
                {t(`settingsCategories.${category.id}.label`, category.label)}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t(`settingsCategories.${category.id}.description`, category.description)}
            </Typography>
        </Box>
    );
}
