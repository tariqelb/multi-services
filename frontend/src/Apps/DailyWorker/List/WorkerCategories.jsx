// src/Apps/DailyWorker/List/WorkerCategories.jsx
// "Explore categories" strip of the Daily worker list (same layout as the
// real estate and vehicles ones): the most asked trades, with photos.
//
// Photos: see workerPhotos.js (local copy, else Pexels). A trade without a
// photo, or whose photo does not load, shows its icon.

import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import PlumbingRoundedIcon from "@mui/icons-material/PlumbingRounded";
import ElectricalServicesRoundedIcon from "@mui/icons-material/ElectricalServicesRounded";
import FormatPaintRoundedIcon from "@mui/icons-material/FormatPaintRounded";
import FoundationRoundedIcon from "@mui/icons-material/FoundationRounded";
import GridOnRoundedIcon from "@mui/icons-material/GridOnRounded";
import CarpenterRoundedIcon from "@mui/icons-material/CarpenterRounded";
import CleaningServicesRoundedIcon from "@mui/icons-material/CleaningServicesRounded";
import AcUnitRoundedIcon from "@mui/icons-material/AcUnitRounded";
import WindowRoundedIcon from "@mui/icons-material/WindowRounded";
import HardwareRoundedIcon from "@mui/icons-material/HardwareRounded";
import SolarPowerRoundedIcon from "@mui/icons-material/SolarPowerRounded";
import YardRoundedIcon from "@mui/icons-material/YardRounded";
import CarRepairRoundedIcon from "@mui/icons-material/CarRepairRounded";
import KitchenRoundedIcon from "@mui/icons-material/KitchenRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import HandymanRoundedIcon from "@mui/icons-material/HandymanRounded";
import ContentCutRoundedIcon from "@mui/icons-material/ContentCutRounded";

import { labelOf, langOf, tradeOf, useWorkerOptions } from "../workerOptions";
import { workerPhoto } from "../workerPhotos";

// key = trade id sent to the API (and photo name), "" = all trades.
const WORKER_CATEGORIES = [
    { key: "", photo: "all", icon: AppsRoundedIcon, color: "#2563EB" },
    { key: "plumber", icon: PlumbingRoundedIcon, color: "#0EA5E9" },
    { key: "electrician", icon: ElectricalServicesRoundedIcon, color: "#F59E0B" },
    { key: "painter", icon: FormatPaintRoundedIcon, color: "#DB2777" },
    { key: "mason", icon: FoundationRoundedIcon, color: "#B45309" },
    { key: "tiler", icon: GridOnRoundedIcon, color: "#0F766E" },
    { key: "carpenter", icon: CarpenterRoundedIcon, color: "#92400E" },
    { key: "cleaning", icon: CleaningServicesRoundedIcon, color: "#7C3AED" },
    { key: "hvac", icon: AcUnitRoundedIcon, color: "#0284C7" },
    { key: "aluminium", icon: WindowRoundedIcon, color: "#475569" },
    { key: "welder", icon: HardwareRoundedIcon, color: "#DC2626" },
    { key: "solar", icon: SolarPowerRoundedIcon, color: "#CA8A04" },
    { key: "gardener", icon: YardRoundedIcon, color: "#15803D" },
    { key: "mechanic", icon: CarRepairRoundedIcon, color: "#1D4ED8" },
    { key: "appliances", icon: KitchenRoundedIcon, color: "#6366F1" },
    { key: "mover", icon: LocalShippingRoundedIcon, color: "#EA580C" },
    { key: "handyman", icon: HandymanRoundedIcon, color: "#0D9488" },
    { key: "beauty", icon: ContentCutRoundedIcon, color: "#BE185D" },
];

export default function WorkerCategories({ selected = "", onSelect }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const { options } = useWorkerOptions();
    // Photos that failed to load: their tile shows the icon.
    const [failed, setFailed] = useState(() => new Set());

    // Trades that no longer exist in the list are left out (once the list is loaded).
    const items = WORKER_CATEGORIES.filter(({ key }) => !key || !options || tradeOf(options, key));
    const labelFor = (key) => (key ? labelOf(tradeOf(options, key), lang) || key : t("workersApp.categories.all", "All workers"));

    return (
        <Box sx={{ px: { xs: 2, sm: 3, md: 4 }, pt: { xs: 2.5, md: 3.5 }, pb: 1, width: "100%", boxSizing: "border-box" }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
                {t("workersApp.categories.title", "Explore Categories")}
            </Typography>

            <Box sx={{ display: "flex", gap: 1.5, overflowX: "auto", pb: 1.5, scrollSnapType: "x proximity", scrollbarWidth: "thin" }}>
                {items.map(({ key, photo: photoName, icon: Icon, color }) => {
                    const name = photoName || key;
                    const label = labelFor(key);
                    const active = selected === key;
                    const photo = failed.has(name) ? "" : workerPhoto(name);

                    return (
                        <Box
                            key={key || "all"}
                            role="button"
                            tabIndex={0}
                            aria-pressed={active}
                            aria-label={label}
                            onClick={() => onSelect(key)}
                            onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                    event.preventDefault();
                                    onSelect(key);
                                }
                            }}
                            sx={{
                                flex: "0 0 auto",
                                width: { xs: 104, md: 118 },
                                cursor: "pointer",
                                scrollSnapAlign: "start",
                                textAlign: "center",
                                outline: "none",
                                "&:hover img, &:focus-visible img, &:hover .cat-icon, &:focus-visible .cat-icon": { transform: "scale(1.06)" },
                                "&:focus-visible .cat-img": { boxShadow: "0 0 0 3px rgba(37,99,235,.45)" },
                            }}
                        >
                            <Box
                                className="cat-img"
                                sx={{
                                    height: { xs: 72, md: 80 },
                                    borderRadius: "14px",
                                    overflow: "hidden",
                                    border: active ? "2px solid" : "1px solid",
                                    borderColor: active ? "primary.main" : "divider",
                                    display: "grid",
                                    placeItems: "center",
                                    background: photo ? "#E2E8F0" : `linear-gradient(135deg, ${color}14 0%, ${color}33 100%)`,
                                }}
                            >
                                {photo ? (
                                    <Box
                                        component="img"
                                        src={photo}
                                        alt=""
                                        loading="lazy"
                                        onError={() => setFailed((previous) => new Set(previous).add(name))}
                                        sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform .25s ease" }}
                                    />
                                ) : (
                                    <Icon className="cat-icon" sx={{ fontSize: 38, color, transition: "transform .25s ease" }} />
                                )}
                            </Box>
                            <Typography
                                variant="caption"
                                sx={{ display: "block", mt: 0.75, fontWeight: active ? 800 : 600, lineHeight: 1.25, color: active ? "primary.main" : "text.primary" }}
                            >
                                {label}
                            </Typography>
                        </Box>
                    );
                })}
            </Box>
        </Box>
    );
}
