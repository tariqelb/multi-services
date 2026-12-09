// src/Apps/Companies/Components/ServicesEditor.jsx
// The catalogue of a company: each service with a short description, a
// price (fixed, from, per hour / day, or on request). Order with the arrows.

import { useTranslation } from "react-i18next";
import { Box, Button, IconButton, InputAdornment, MenuItem, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";

import { PRICE_TYPES, emptyService, priceTypeLabel } from "../companyFormat";

const MAX = 30;

export default function ServicesEditor({ value = [], onChange, errors = {} }) {
    const { t } = useTranslation();
    const set = (index, patch) => onChange(value.map((item, position) => (position === index ? { ...item, ...patch } : item)));
    const move = (index, step) => {
        const next = [...value];
        const target = index + step;
        if (target < 0 || target >= next.length) return;
        [next[index], next[target]] = [next[target], next[index]];
        onChange(next);
    };

    return (
        <Stack spacing={1.5}>
            {value.map((service, index) => (
                <Paper key={index} variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "14px" }}>
                    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                        <Typography sx={{ fontWeight: 800 }}>{t("companyApp.form.serviceNumber", "Service {{number}}", { number: index + 1 })}</Typography>
                        <Stack direction="row">
                            <IconButton size="small" disabled={index === 0} onClick={() => move(index, -1)} aria-label={t("companyApp.form.up", "Up")}>
                                <ArrowUpwardRoundedIcon fontSize="small" />
                            </IconButton>
                            <IconButton size="small" disabled={index === value.length - 1} onClick={() => move(index, 1)} aria-label={t("companyApp.form.down", "Down")}>
                                <ArrowDownwardRoundedIcon fontSize="small" />
                            </IconButton>
                            <Tooltip title={t("companyApp.form.removeService", "Remove this service")}>
                                <IconButton size="small" onClick={() => onChange(value.filter((_, position) => position !== index))}>
                                    <DeleteOutlineRoundedIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        </Stack>
                    </Stack>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "2fr 1fr 1fr" }, gap: 1.5 }}>
                        <TextField
                            size="small"
                            required
                            label={t("companyApp.form.serviceTitle", "Service")}
                            placeholder={t("companyApp.form.serviceTitleHint", "e.g. Flat cleaning, Logo design, Oil change")}
                            value={service.title}
                            onChange={(event) => set(index, { title: event.target.value })}
                            error={Boolean(errors[`services.${index}.title`])}
                            helperText={errors[`services.${index}.title`]}
                            slotProps={{ htmlInput: { maxLength: 80 } }}
                        />
                        <TextField select size="small" label={t("companyApp.form.priceType", "Price")} value={service.priceType} onChange={(event) => set(index, { priceType: event.target.value })}>
                            {PRICE_TYPES.map((item) => (
                                <MenuItem key={item.value} value={item.value}>{priceTypeLabel(t, item.value)}</MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            size="small"
                            type="number"
                            label={t("companyApp.form.amount", "Amount")}
                            disabled={service.priceType === "quote"}
                            value={service.priceType === "quote" ? "" : service.price}
                            onChange={(event) => set(index, { price: event.target.value })}
                            error={Boolean(errors[`services.${index}.price`])}
                            helperText={errors[`services.${index}.price`]}
                            slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("companyApp.currency", "MAD")}</InputAdornment> } }}
                        />
                        <TextField
                            size="small"
                            multiline
                            minRows={1}
                            label={t("companyApp.form.serviceDescription", "What is included (optional)")}
                            value={service.description}
                            onChange={(event) => set(index, { description: event.target.value })}
                            slotProps={{ htmlInput: { maxLength: 500 } }}
                            sx={{ gridColumn: "1 / -1" }}
                        />
                    </Box>
                </Paper>
            ))}
            {errors.services && <Typography variant="caption" color="error">{errors.services}</Typography>}
            <Box>
                <Button variant="outlined" color="secondary" startIcon={<AddRoundedIcon />} disabled={value.length >= MAX} onClick={() => onChange([...value, emptyService()])}>
                    {t("companyApp.form.addService", "Add a service")}
                </Button>
            </Box>
        </Stack>
    );
}
