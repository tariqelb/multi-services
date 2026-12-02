// src/Apps/Driver/Profile/FavoriteDriversPage.jsx
// /driver/favorites — sidebar "My favourite drivers".

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Chip } from "@mui/material";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";

import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import FavoriteDriversList from "./FavoriteDriversList";

export default function FavoriteDriversPage() {
    const { t } = useTranslation();
    const [count, setCount] = useState(null);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <PageHeader
                icon={<FavoriteRoundedIcon />}
                title={t("driverApp.favorites.title", "My favourite drivers")}
                subtitle={t("driverApp.favorites.subtitle", "The taxi drivers you saved with the heart. Ask one of them directly: the request goes to him only.")}
                action={count != null ? <Chip color="error" variant="outlined" sx={{ fontWeight: 700 }} label={t("driverApp.favorites.count", "{{count}} drivers", { count })} /> : null}
            />
            <Box sx={{ mt: 2.5 }}>
                <FavoriteDriversList onCount={setCount} />
            </Box>
        </Box>
    );
}
