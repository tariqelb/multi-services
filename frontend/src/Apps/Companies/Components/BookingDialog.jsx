// src/Apps/Companies/Components/BookingDialog.jsx
// Book a "bookable" service: choose the branch, the day (next 14 days), a
// free time, add a note, send. The company confirms or declines.
// API: GET /api/company/companies/:id/slots ; POST /api/company/companies/:id/appointments

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from "@mui/material";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";

import axiosInstance from "../../../api/axiosInstance";
import { langOf, moroccoDay, servicePrice } from "../companyFormat";

const DAYS = 14;

export default function BookingDialog({ open, onClose, company, serviceId: initialService }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const bookable = useMemo(() => (company?.services || []).filter((service) => service.bookable), [company]);
    const branches = (company?.branches || []).filter((branch) => branch.hours?.length);
    const [serviceId, setServiceId] = useState(initialService || bookable[0]?.id || "");
    const [branch, setBranch] = useState(0);
    const [day, setDay] = useState(moroccoDay(0));
    const [slots, setSlots] = useState({ loading: false, list: [], error: "" });
    const [time, setTime] = useState("");
    const [note, setNote] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    const [lastInitial, setLastInitial] = useState(initialService);
    if (initialService !== lastInitial) {
        setLastInitial(initialService);
        if (initialService) setServiceId(initialService);
    }

    const days = useMemo(() => Array.from({ length: DAYS }, (_, index) => moroccoDay(index)), []);
    const service = bookable.find((item) => item.id === serviceId);

    useEffect(() => {
        if (!open || !company?.id || !serviceId) return undefined;
        let cancelled = false;
        (async () => {
            try {
                setSlots({ loading: true, list: [], error: "" });
                setTime("");
                const { data } = await axiosInstance.get(`/company/companies/${company.id}/slots`, { params: { serviceId, day, branch } });
                if (!cancelled) setSlots({ loading: false, list: data.slots || [], error: "" });
            } catch (requestError) {
                if (!cancelled) setSlots({ loading: false, list: [], error: requestError.response?.data?.message || t("companyApp.booking.slotsFailed", "Unable to load the free times.") });
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [open, company?.id, serviceId, day, branch, t]);

    const book = async () => {
        try {
            setSending(true);
            setError("");
            const { data } = await axiosInstance.post(`/company/companies/${company.id}/appointments`, { serviceId, day, time, branch, note });
            onClose();
            navigate(`/services-companies/appointments/${data.appointmentId}`);
        } catch (requestError) {
            if (requestError.response?.status === 401) return navigate("/login");
            setError(requestError.response?.data?.message || t("companyApp.booking.failed", "Unable to book this appointment."));
        } finally {
            setSending(false);
        }
    };

    const dayText = (value) => new Intl.DateTimeFormat(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));

    return (
        <Dialog open={open} onClose={sending ? undefined : onClose} fullWidth maxWidth="sm">
            <DialogTitle sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
                <EventAvailableRoundedIcon color="secondary" />
                {t("companyApp.booking.title", "Book an appointment")}
            </DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{ pt: 1 }}>
                    <TextField select label={t("companyApp.booking.service", "Service")} value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
                        {bookable.map((item) => (
                            <MenuItem key={item.id} value={item.id}>
                                {item.title} · {servicePrice(t, item, lang)} · {t("companyApp.booking.minutes", "{{count}} min", { count: item.duration })}
                            </MenuItem>
                        ))}
                    </TextField>
                    {branches.length > 1 && (
                        <TextField select label={t("companyApp.booking.branch", "Where")} value={branch} onChange={(event) => setBranch(Number(event.target.value))}>
                            {(company.branches || []).map((item, index) =>
                                item.hours?.length ? (
                                    <MenuItem key={index} value={index}>
                                        {[item.name, item.address, item.city].filter(Boolean).join(", ")}
                                    </MenuItem>
                                ) : null
                            )}
                        </TextField>
                    )}
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("companyApp.booking.day", "Day")}</Typography>
                        <Stack direction="row" sx={{ gap: 0.75, overflowX: "auto", pb: 0.5 }}>
                            {days.map((value) => (
                                <Chip key={value} clickable label={dayText(value)} color={day === value ? "secondary" : "default"} variant={day === value ? "filled" : "outlined"} onClick={() => setDay(value)} sx={{ flexShrink: 0 }} />
                            ))}
                        </Stack>
                    </Box>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("companyApp.booking.time", "Free times")}</Typography>
                        {slots.loading ? (
                            <CircularProgress size={22} />
                        ) : slots.error ? (
                            <Alert severity="warning">{slots.error}</Alert>
                        ) : !slots.list.length ? (
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("companyApp.booking.noSlot", "No free time this day: choose another day.")}</Typography>
                        ) : (
                            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", gap: 0.75 }} dir="ltr">
                                {slots.list.map((value) => (
                                    <Button key={value} size="small" variant={time === value ? "contained" : "outlined"} color="secondary" onClick={() => setTime(value)}>
                                        {value}
                                    </Button>
                                ))}
                            </Box>
                        )}
                    </Box>
                    <TextField multiline minRows={2} label={t("companyApp.booking.note", "Note for the company (optional)")} value={note} onChange={(event) => setNote(event.target.value)} slotProps={{ htmlInput: { maxLength: 400 } }} />
                    {company?.booking?.note && <Alert severity="info">{company.booking.note}</Alert>}
                    {service && time && (
                        <Alert severity="success" icon={false}>
                            {t("companyApp.booking.summary", "{{service}} on {{day}} at {{time}}. The company confirms it; you get a notification.", { service: service.title, day: dayText(day), time })}
                        </Alert>
                    )}
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={sending}>{t("companyApp.actions.cancel", "Cancel")}</Button>
                <Button variant="contained" color="secondary" onClick={book} disabled={sending || !time || !serviceId}>
                    {t("companyApp.booking.send", "Book")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
