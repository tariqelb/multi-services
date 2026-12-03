// src/Apps/Transporter/Admin/Statistics/TransporterTabShell.jsx
// One tab of Transporter statistics: title, period, refresh, loading and error; the
// tab draws its content from the data of /api/transporter/admin/statistics/:section.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Stack } from "@mui/material";

import { ErrorBanner, LoadingState, RangeSelect, RefreshButton, SectionHeader, useAnalyticsData } from "../../../../Components/Analytics/AnalyticsUI";
import { getLocale } from "../../../../Components/Analytics/analyticsUtils";
import { langOf } from "../../transporterFormat";

export default function TransporterTabShell({ section, icon, titleKey, title, subtitleKey, subtitle, children }) {
    const { t, i18n } = useTranslation();
    const [range, setRange] = useState("30d");
    const { data, loading, error, reload } = useAnalyticsData(`/transporter/admin/statistics/${section}`, { range });
    if (loading && !data) return <LoadingState />;
    return (
        <Stack spacing={3}>
            <SectionHeader icon={icon} title={t(titleKey, title)} subtitle={subtitleKey ? t(subtitleKey, subtitle) : subtitle}>
                <RangeSelect value={range} onChange={setRange} />
                <RefreshButton onClick={reload} loading={loading} />
            </SectionHeader>
            <ErrorBanner error={error} />
            {children({ data: data || {}, t, locale: getLocale(i18n.language), lang: langOf(i18n) })}
        </Stack>
    );
}
