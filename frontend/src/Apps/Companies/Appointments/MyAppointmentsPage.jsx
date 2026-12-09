// src/Apps/Companies/Appointments/MyAppointmentsPage.jsx
// /services-companies/my-appointments — my appointments with companies (as a client).
// API: GET /api/company/appointments/mine

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Skeleton, Stack, Typography } from "@mui/material";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import useCompanyLive from "../useCompanyLive";
import AppointmentListItem from "../Components/AppointmentListItem";

export default function MyAppointmentsPage() {
    const { t } = useTranslation();
    const [state, setState] = useState({ loading: true, items: [], error: "", now: 0 });
    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/company/appointments/mine");
            setState({ loading: false, items: data.appointments || [], error: "", now: Date.now() });
        } catch (requestError) {
            setState({ loading: false, items: [], now: 0, error: requestError.response?.data?.message || t("companyApp.appointment.loadFailed", "Unable to load the appointments.") });
        }
    }, [t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive(() => load(), { match: (payload) => payload.type === "appointment:update" });

    const now = state.now;
    const coming = state.items.filter((item) => ["pending", "confirmed"].includes(item.status) && new Date(item.start).getTime() >= now - 3600000).reverse();
    const past = state.items.filter((item) => !coming.includes(item));

    return (
        <Stack component="main" sx={{ ...pagePaddingSx, maxWidth: 900, mx: "auto" }} spacing={1.5}>
            <PageHeader icon={<EventAvailableRoundedIcon />} title={t("companyApp.nav.myAppointments", "My appointments")} subtitle={t("companyApp.appointment.mineSubtitle", "Appointments you booked with companies.")} />
            {state.error && <Alert severity="error">{state.error}</Alert>}
            {state.loading && Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={72} />)}
            {!state.loading && !state.items.length && <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>{t("companyApp.appointment.none", "No appointment yet. Book one from a company's page.")}</Typography>}
            {coming.length > 0 && <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("companyApp.appointment.coming", "Coming")}</Typography>}
            {coming.map((item) => (
                <AppointmentListItem key={item.id} appointment={item} />
            ))}
            {past.length > 0 && <Typography variant="h6" sx={{ fontWeight: 800, pt: 1 }}>{t("companyApp.appointment.past", "Past and cancelled")}</Typography>}
            {past.map((item) => (
                <AppointmentListItem key={item.id} appointment={item} />
            ))}
        </Stack>
    );
}
