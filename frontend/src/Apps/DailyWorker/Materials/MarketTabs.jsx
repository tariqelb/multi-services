// src/Apps/DailyWorker/Materials/MarketTabs.jsx
// The two parts of the material market: what people offer (sale / rent)
// and what people are looking for (wanted ads).

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Tab, Tabs } from "@mui/material";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";

export default function MarketTabs({ value }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Tabs
            value={value}
            onChange={(_, next) => navigate(next === "wanted" ? "/daily-worker/materials/wanted" : "/daily-worker/materials")}
            variant="fullWidth"
            sx={{
                mt: { xs: 2, sm: 2.5 },
                mb: { xs: 2, sm: 2.5 },
                bgcolor: "background.paper",
                borderRadius: 3,
                border: "1px solid",
                borderColor: "divider",
                "& .MuiTab-root": { minHeight: 52, textTransform: "none", fontWeight: 700, fontSize: { xs: 13, sm: 15 } },
            }}
        >
            <Tab value="offers" icon={<StorefrontOutlinedIcon />} iconPosition="start" label={t("workersApp.materials.tabs.offers", "For sale & rent")} />
            <Tab value="wanted" icon={<PersonSearchOutlinedIcon />} iconPosition="start" label={t("workersApp.materials.tabs.wanted", "Wanted")} />
        </Tabs>
    );
}
