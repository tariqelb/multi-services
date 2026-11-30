// src/Apps/DailyWorker/Jobs/JobCard.jsx
//
// One job request in a list: trade, title, city, when, budget, status and
// what matters to the reader (answers for the client, my answer for a worker).

import { useTranslation } from "react-i18next";
import { Badge, Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import MicRoundedIcon from "@mui/icons-material/MicRounded";
import PhotoOutlinedIcon from "@mui/icons-material/PhotoOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";

import { cityName } from "../workerFormat";
import { langOf, tradeName } from "../workerOptions";
import { STATUS_COLORS, budgetLabel, durationLabel, statusLabel, whenText } from "./jobFormat";

export default function JobCard({ job, options, onClick, footer }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const unread = job.counts?.unread || 0;

    return (
        <Card elevation={0} sx={{ height: "100%", borderRadius: 4, border: "1px solid", borderColor: "divider", transition: "box-shadow .2s", "&:hover": { boxShadow: "0 12px 30px rgba(15,23,42,.08)" } }}>
            <CardActionArea onClick={onClick} sx={{ p: 2.25, height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch", gap: 1.25 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                    <Typography variant="body2" sx={{ color: "primary.main", fontWeight: 800 }} noWrap>
                        {tradeName(options, job, lang, t("workersApp.trade.other", "Other"))}
                    </Typography>
                    <Chip size="small" label={statusLabel(t, job.status)} color={STATUS_COLORS[job.status] || "default"} variant={job.status === "open" ? "filled" : "outlined"} sx={{ fontWeight: 700 }} />
                </Stack>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.3 }}>
                    {job.title}
                </Typography>
                <Stack spacing={0.6} sx={{ color: "text.secondary" }}>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                        <PlaceOutlinedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2" noWrap>{[job.neighborhood, cityName(job.city, lang)].filter(Boolean).join(", ")}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                        <EventOutlinedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2">{[whenText(t, job, lang), durationLabel(t, job)].filter(Boolean).join(" · ")}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                        <PaymentsOutlinedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="body2">{budgetLabel(t, job, lang)}</Typography>
                    </Stack>
                </Stack>
                <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75 }}>
                    {job.workersNeeded > 1 && <Chip size="small" icon={<GroupsOutlinedIcon />} label={t("workersApp.jobs.card.workers", "{{count}} workers", { count: job.workersNeeded })} />}
                    {job.audio && <Chip size="small" icon={<MicRoundedIcon />} label={t("workersApp.jobs.card.voice", "Voice note")} />}
                    {job.photos?.length > 0 && <Chip size="small" icon={<PhotoOutlinedIcon />} label={job.photos.length} />}
                </Stack>
                <Box sx={{ flex: 1 }} />
                {job.counts && (
                    <Badge color="error" badgeContent={unread} invisible={!unread} sx={{ alignSelf: "flex-start", "& .MuiBadge-badge": { insetInlineEnd: -10 } }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {t("workersApp.jobs.card.interested", "{{count}} interested workers", { count: job.counts.interested || 0 })}
                        </Typography>
                    </Badge>
                )}
                {footer}
            </CardActionArea>
        </Card>
    );
}
