// src/Apps/DailyWorker/Materials/MaterialPrices.jsx
// Sale and rent prices, big, at the top of a listing's sidebar.

import { useTranslation } from "react-i18next";
import { Box, Stack, Typography } from "@mui/material";

import { langOf, money, rentPriceText, salePriceText } from "./materialFormat";

export default function MaterialPrices({ material }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const sale = salePriceText(t, material, lang);
    const rent = rentPriceText(t, material, lang);
    return (
        <Stack spacing={0.5}>
            {sale && (
                <Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {t("workersApp.materials.forSale", "For sale")}
                        {material.forSale.negotiable ? ` · ${t("workersApp.materials.negotiable", "negotiable")}` : ""}
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: "1.45rem", color: "tintText.1D4ED8", lineHeight: 1.2 }}>{sale}</Typography>
                </Box>
            )}
            {rent && (
                <Box>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {t("workersApp.materials.forRent", "For rent")}
                        {material.forRent.deposit ? ` · ${t("workersApp.materials.depositShort", "deposit {{amount}}", { amount: money(material.forRent.deposit, lang) })}` : ""}
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: "1.45rem", color: "tintText.6D28D9", lineHeight: 1.2 }}>{rent}</Typography>
                </Box>
            )}
        </Stack>
    );
}
