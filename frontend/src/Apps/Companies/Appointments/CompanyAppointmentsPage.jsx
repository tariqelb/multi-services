// src/Apps/Companies/Appointments/CompanyAppointmentsPage.jsx
// /services-companies/appointments — my company's appointments: to confirm,
// coming (grouped by day), past. API: GET /api/company/appointments/company?tab=

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Paper, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import EventNoteRoundedIcon from "@mui/icons-material/EventNoteRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import useCompanyLive from "../useCompanyLive";
import AppointmentListItem from "../Components/AppointmentListItem";
import { formatDate, langOf } from "../companyFormat";

const TABS = ["pending", "upcoming", "past"];

export default function CompanyAppointmentsPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "upcoming";
    const [state, setState] = useState({ loading: true, items: [], error: "" });
    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/company/appointments/company", { params: { tab } });
            setState({ loading: false, items: data.appointments || [], error: "" });
        } catch (requestError) {
            setState({ loading: false, items: [], error: requestError.response?.data?.message || t("companyApp.appointment.loadFailed", "Unable to load the appointments.") });
        }
    }, [tab, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive(() => load(), { match: (payload) => payload.type === "appointment:update", pollMs: 120000 });

    const days = [];
    for (const item of state.items) {
        const key = formatDate(item.start, lang, false);
        const last = days[days.length - 1];
        if (last?.key === key) last.items.push(item);
        else days.push({ key, items: [item] });
    }

    return (
        <Stack component="main" sx={{ ...pagePaddingSx, maxWidth: 900, mx: "auto" }} spacing={1.5}>
            <PageHeader icon={<EventNoteRoundedIcon />} title={t("companyApp.nav.appointments", "Appointments")} subtitle={t("companyApp.appointment.companySubtitle", "Confirm the new ones quickly: the client is waiting.")} />
            <Paper variant="outlined" sx={{ borderRadius: "14px" }}>
                <Tabs value={tab} onChange={(_, value) => setParams(value === "upcoming" ? {} : { tab: value }, { replace: true })} textColor="secondary" indicatorColor="secondary" variant="fullWidth">
                    <Tab value="pending" label={t("companyApp.appointment.tabs.pending", "To confirm")} />
                    <Tab value="upcoming" label={t("companyApp.appointment.tabs.upcoming", "Coming")} />
                    <Tab value="past" label={t("companyApp.appointment.tabs.past", "Past")} />
                </Tabs>
            </Paper>
            {state.error && <Alert severity="error">{state.error}</Alert>}
            {state.loading && Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={72} />)}
            {!state.loading && !state.items.length && <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>{t("companyApp.board.empty", "Nothing here yet.")}</Typography>}
            {days.map((day) => (
                <Stack key={day.key} spacing={1}>
                    <Typography sx={{ fontWeight: 800, pt: 1 }}>{day.key}</Typography>
                    {day.items.map((item) => (
                        <AppointmentListItem key={item.id} appointment={item} />
                    ))}
                </Stack>
            ))}
        </Stack>
    );
}
