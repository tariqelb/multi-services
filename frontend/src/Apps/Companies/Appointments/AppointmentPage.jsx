// src/Apps/Companies/Appointments/AppointmentPage.jsx
// /services-companies/appointments/:id — one appointment.
//   The client: company, service, day and time, place, status; cancel; rate after.
//   The company: client, phone, confirm / decline; after the time: done / no-show; rate.
// API: /api/company/appointments/:id ...

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Avatar, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import EventRoundedIcon from "@mui/icons-material/EventRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import useCompanyLive from "../useCompanyLive";
import CompanyLogo from "../Components/CompanyLogo";
import ContactButtons from "../Components/ContactButtons";
import RateDialog from "../Components/RateDialog";
import { COLOR, appointmentStatusLabel, appointmentTone, formatDate, langOf, money, timeOf } from "../companyFormat";

export default function AppointmentPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [item, setItem] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [rateOpen, setRateOpen] = useState(false);
    // Time of the last load (the buttons depend on it; refreshed with the page).
    const [now, setNow] = useState(() => Date.now());

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/company/appointments/${id}`);
            setItem(data.appointment);
            setNow(Date.now());
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyApp.appointment.notFound", "Appointment not found."));
        }
    }, [id, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive(() => load(), { match: (payload) => payload.appointmentId === id });

    const act = async (action) => {
        try {
            setBusy(true);
            setError("");
            await axiosInstance.post(`/company/appointments/${id}/${action}`);
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyApp.actions.failed", "Something went wrong, try again."));
        } finally {
            setBusy(false);
        }
    };

    if (!item && error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!item) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress color="secondary" /></Box>;

    const isCompany = item.role === "company";
    const started = new Date(item.start).getTime() <= now;
    const live = ["pending", "confirmed"].includes(item.status);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 720, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />} onClick={() => navigate(isCompany ? "/services-companies/appointments" : "/services-companies/my-appointments")} sx={{ mb: 1.5 }}>
                {isCompany ? t("companyApp.nav.appointments", "Appointments") : t("companyApp.nav.myAppointments", "My appointments")}
            </Button>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "18px" }}>
                <Stack spacing={2}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                        <Typography variant="h5" sx={{ fontWeight: 900 }}>{item.serviceTitle}</Typography>
                        <Chip sx={{ bgcolor: appointmentTone(item.status), color: "#fff", fontWeight: 700 }} label={appointmentStatusLabel(t, item.status)} />
                    </Stack>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <EventRoundedIcon sx={{ color: COLOR }} />
                        <Typography sx={{ fontWeight: 700 }}>{formatDate(item.start, lang, false)} · <span dir="ltr">{timeOf(item.start, lang)}–{timeOf(item.end, lang)}</span></Typography>
                    </Stack>
                    {item.branchText && (
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <PlaceRoundedIcon sx={{ color: COLOR }} />
                            <Typography>{item.branchText}</Typography>
                        </Stack>
                    )}
                    {item.price != null && <Typography sx={{ fontWeight: 800 }}>{money(t, item.price, lang)}</Typography>}
                    {item.note && <Alert severity="info" icon={false}>{item.note}</Alert>}

                    {!isCompany && item.company && (
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => navigate(`/services-companies/${item.company.id}`)}>
                            <CompanyLogo company={item.company} size={44} />
                            <Typography sx={{ fontWeight: 800 }}>{item.company.name}</Typography>
                        </Stack>
                    )}
                    {isCompany && item.client && (
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                            <Avatar src={item.client.profileImage ? getImageUrl(item.client.profileImage) : undefined}>{item.client.name?.charAt(0)}</Avatar>
                            <Typography sx={{ fontWeight: 800 }}>{item.client.name}</Typography>
                        </Stack>
                    )}
                    {item.contact && <ContactButtons contact={item.contact} />}

                    {item.status === "pending" && !isCompany && <Alert severity="info">{t("companyApp.appointment.waiting", "The company confirms your appointment soon: you get a notification.")}</Alert>}

                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                        {isCompany && item.status === "pending" && (
                            <>
                                <Button variant="contained" color="success" startIcon={<CheckRoundedIcon />} disabled={busy} onClick={() => act("confirm")}>{t("companyApp.appointment.confirm", "Confirm")}</Button>
                                <Button variant="outlined" color="error" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={() => act("decline")}>{t("companyApp.appointment.decline", "Decline")}</Button>
                            </>
                        )}
                        {isCompany && item.status === "confirmed" && started && (
                            <>
                                <Button variant="contained" color="secondary" disabled={busy} onClick={() => act("done")}>{t("companyApp.appointment.done", "Done")}</Button>
                                <Button variant="outlined" disabled={busy} onClick={() => act("no-show")}>{t("companyApp.appointment.noShow", "The client did not come")}</Button>
                            </>
                        )}
                        {live && !started && (
                            <Button color="error" disabled={busy} onClick={() => act("cancel")}>{t("companyApp.appointment.cancel", "Cancel the appointment")}</Button>
                        )}
                        {item.status === "declined" && !isCompany && item.company && (
                            <Button variant="contained" color="secondary" onClick={() => navigate(`/services-companies/${item.company.id}?tab=services`)}>{t("companyApp.appointment.another", "Choose another time")}</Button>
                        )}
                        {item.status === "done" && !item.rated && (
                            <Button variant="outlined" startIcon={<StarRoundedIcon />} onClick={() => setRateOpen(true)}>{isCompany ? t("companyApp.rate.client", "Rate the client") : t("companyApp.rate.company", "Rate the company")}</Button>
                        )}
                    </Stack>
                </Stack>
            </Paper>
            <RateDialog
                open={rateOpen}
                url={`/company/appointments/${id}/review`}
                title={isCompany ? t("companyApp.rate.client", "Rate the client") : t("companyApp.rate.company", "Rate the company")}
                subtitle={item.serviceTitle}
                onClose={() => setRateOpen(false)}
                onDone={() => {
                    setRateOpen(false);
                    load();
                }}
            />
        </Box>
    );
}
