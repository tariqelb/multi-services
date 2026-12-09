// src/Components/Business/BrandPicker.jsx
// One image picked for the logo or the cover of a business page: shown at
// once, uploaded after saving. wide = the cover.

import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Box, Button, Stack, Typography } from "@mui/material";

import getImageUrl from "../../utils/getImageUrl";
import BusinessLogo from "./BusinessLogo";

export default function BrandPicker({ label, hint, current, file, onPick, onRemove, wide = false, item, color = "#7C3AED" }) {
    const { t } = useTranslation();
    const input = useRef(null);
    const preview = file ? URL.createObjectURL(file) : current ? getImageUrl(current) : "";
    return (
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            {wide ? (
                <Box sx={{ width: 180, height: 72, borderRadius: "12px", flexShrink: 0, background: preview ? `center / cover no-repeat url(${preview})` : `linear-gradient(135deg, #1E293B, ${color})` }} />
            ) : (
                <BusinessLogo item={{ ...item, logo: preview ? { path: preview } : null }} color={color} size={72} />
            )}
            <Box>
                <Typography sx={{ fontWeight: 700 }}>{label}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>{hint}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
                    <Button size="small" variant="outlined" onClick={() => input.current?.click()}>{preview ? t("business.brand.change", "Change") : t("business.brand.choose", "Choose")}</Button>
                    {preview && <Button size="small" color="error" onClick={onRemove}>{t("business.brand.remove", "Remove")}</Button>}
                </Stack>
            </Box>
            <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) => {
                    const picked = event.target.files?.[0];
                    if (picked) onPick(picked);
                    event.target.value = "";
                }}
            />
        </Stack>
    );
}
