// src/Apps/DailyWorker/Materials/WantedCard.jsx
// One wanted ad ("I am looking for…"): what, buy / rent, budget, when, where.

import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";

import getImageUrl from "../../../utils/getImageUrl";
import WorkerAvatar from "../Components/WorkerAvatar";
import { cityName, fullName } from "../workerFormat";
import {
    WANTED_KIND_COLORS,
    WANTED_STATUS_COLORS,
    budgetText,
    categoryLabel,
    formatDay,
    langOf,
    neededText,
    wantedKindLabel,
    wantedState,
    wantedStatusLabel,
} from "./materialFormat";

export default function WantedCard({ wanted, options, onClick, footer }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const image = getImageUrl(wanted.images?.[0]?.path);
    const state = wantedState(wanted);
    const when = neededText(t, wanted, lang);

    return (
        <Card
            elevation={0}
            sx={{
                height: "100%",
                borderRadius: 4,
                overflow: "hidden",
                border: "1px solid",
                borderColor: "divider",
                display: "flex",
                flexDirection: "column",
                transition: "box-shadow .2s, transform .2s",
                "&:hover": { boxShadow: "0 14px 34px rgba(15, 23, 42, 0.10)", transform: "translateY(-2px)" },
            }}
        >
            <CardActionArea onClick={onClick} sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                <Box sx={{ position: "relative", height: 120, bgcolor: "tint.EEF2FF", flexShrink: 0 }}>
                    {image ? (
                        <Box component="img" src={image} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    ) : (
                        <Stack sx={{ height: "100%", alignItems: "center", justifyContent: "center", color: "#818CF8" }}>
                            <PersonSearchOutlinedIcon sx={{ fontSize: 48 }} />
                        </Stack>
                    )}
                    <Chip
                        size="small"
                        label={wantedKindLabel(t, wanted.kind)}
                        sx={{ position: "absolute", top: 12, insetInlineStart: 12, fontWeight: 700, bgcolor: WANTED_KIND_COLORS[wanted.kind], color: "#fff" }}
                    />
                    {state !== "open" && (
                        <Chip
                            size="small"
                            color={WANTED_STATUS_COLORS[state]}
                            label={wantedStatusLabel(t, state)}
                            sx={{ position: "absolute", top: 12, insetInlineEnd: 12, fontWeight: 700, ...(WANTED_STATUS_COLORS[state] === "default" && { bgcolor: "rgba(255,255,255,.92)" }) }}
                        />
                    )}
                </Box>

                <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1, flex: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 700 }} noWrap component="div">
                            {t("workersApp.materials.wanted.lookingFor", "Looking for")} · {categoryLabel(options, wanted, lang, t)}
                        </Typography>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", minHeight: "2.6em" }}>
                            {wanted.title}
                        </Typography>
                    </Box>
                    <Typography sx={{ fontWeight: 800, color: "tintText.0F766E" }}>{budgetText(t, wanted, lang)}</Typography>

                    <Stack spacing={0.5} sx={{ color: "text.secondary", mt: "auto" }}>
                        {when && (
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                                <EventOutlinedIcon sx={{ fontSize: 18 }} />
                                <Typography variant="body2">{when}</Typography>
                            </Stack>
                        )}
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
                            <PlaceOutlinedIcon sx={{ fontSize: 18 }} />
                            <Typography variant="body2" noWrap>
                                {[wanted.neighborhood, cityName(wanted.city, lang)].filter(Boolean).join(", ")}
                            </Typography>
                        </Stack>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", pt: 0.5 }}>
                            {wanted.poster ? (
                                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0 }}>
                                    <WorkerAvatar src={wanted.poster.profileImage} name={fullName(wanted.poster)} size={24} />
                                    <Typography variant="caption" noWrap>
                                        {fullName(wanted.poster)} · {formatDay(wanted.createdAt, lang)}
                                    </Typography>
                                </Stack>
                            ) : (
                                <Typography variant="caption">{formatDay(wanted.createdAt, lang)}</Typography>
                            )}
                            {wanted.counts?.offers > 0 && (
                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", flexShrink: 0 }}>
                                    <LocalOfferOutlinedIcon sx={{ fontSize: 16 }} />
                                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                        {wanted.counts.offers}
                                    </Typography>
                                </Stack>
                            )}
                        </Stack>
                    </Stack>
                </Box>
            </CardActionArea>
            {footer}
        </Card>
    );
}
