// src/Apps/Companies/Components/HoursEditor.jsx
// Opening hours of a branch: one line per day (closed, or one or two time
// ranges for split hours), "Same as Monday" for the week.
// value: [{ day, open, close }] (day 0 = Sunday).

import { useTranslation } from "react-i18next";
import { Box, Button, IconButton, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";

import { WEEK_DAYS, dayLabel } from "../companyFormat";

const DEFAULT_RANGE = { open: "09:00", close: "18:00" };

export default function HoursEditor({ value = [], onChange }) {
    const { t } = useTranslation();
    const rangesOf = (day) => value.filter((item) => item.day === day);
    const setDay = (day, ranges) => onChange([...value.filter((item) => item.day !== day), ...ranges.map((range) => ({ day, open: range.open, close: range.close }))].sort((a, b) => a.day - b.day || a.open.localeCompare(b.open)));
    const copyMonday = () => {
        const monday = rangesOf(1);
        onChange([...value.filter((item) => item.day === 1 || item.day === 0 || item.day === 6), ...[2, 3, 4, 5].flatMap((day) => monday.map((range) => ({ day, open: range.open, close: range.close })))].sort((a, b) => a.day - b.day || a.open.localeCompare(b.open)));
    };

    return (
        <Box>
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                <Typography variant="subtitle2">{t("companyApp.form.hours", "Opening hours")}</Typography>
                <Button size="small" startIcon={<ContentCopyRoundedIcon />} onClick={copyMonday} disabled={!rangesOf(1).length}>
                    {t("companyApp.form.copyMonday", "Monday's hours to Tue–Fri")}
                </Button>
            </Stack>
            <Stack spacing={0.75}>
                {WEEK_DAYS.map((day) => {
                    const ranges = rangesOf(day);
                    const open = ranges.length > 0;
                    return (
                        <Stack key={day} direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" }, py: 0.5, borderBottom: "1px dashed", borderColor: "divider" }}>
                            <Stack direction="row" sx={{ alignItems: "center", minWidth: 150 }}>
                                <Switch size="small" checked={open} onChange={(event) => setDay(day, event.target.checked ? [DEFAULT_RANGE] : [])} />
                                <Typography sx={{ fontWeight: 600 }}>{dayLabel(t, day)}</Typography>
                            </Stack>
                            {open ? (
                                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }} dir="ltr">
                                    {ranges.map((range, index) => (
                                        <Stack key={index} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                            <TextField type="time" size="small" value={range.open} onChange={(event) => setDay(day, ranges.map((item, position) => (position === index ? { ...item, open: event.target.value } : item)))} sx={{ width: 136 }} slotProps={{ htmlInput: { step: 900 } }} />
                                            <Typography>–</Typography>
                                            <TextField type="time" size="small" value={range.close} onChange={(event) => setDay(day, ranges.map((item, position) => (position === index ? { ...item, close: event.target.value } : item)))} sx={{ width: 136 }} slotProps={{ htmlInput: { step: 900 } }} />
                                            {index > 0 && (
                                                <IconButton size="small" onClick={() => setDay(day, ranges.filter((_, position) => position !== index))} aria-label={t("companyApp.form.removeRange", "Remove")}>
                                                    <RemoveRoundedIcon fontSize="small" />
                                                </IconButton>
                                            )}
                                        </Stack>
                                    ))}
                                    {ranges.length < 2 && (
                                        <Tooltip title={t("companyApp.form.addRange", "Add a second range (split hours)")}>
                                            <IconButton size="small" onClick={() => setDay(day, [...ranges, { open: "15:00", close: "19:00" }])}>
                                                <AddRoundedIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                </Stack>
                            ) : (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("companyApp.hours.closed", "Closed")}</Typography>
                            )}
                        </Stack>
                    );
                })}
            </Stack>
        </Box>
    );
}
