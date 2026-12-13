// src/Components/MapArea/MapAreaToolbar.jsx
// Buttons over a map: "Draw an area", "Near me" (2 / 5 / 10 / 25 km) and
// "Clear the area". Put it inside the map wrapper (position: relative).

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, ButtonGroup, CircularProgress, Menu, MenuItem, Paper, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import GestureRoundedIcon from "@mui/icons-material/GestureRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";

import { NEAR_ME_RADII } from "./areaGeometry";

const buttonSx = { bgcolor: "background.paper", textTransform: "none", fontWeight: 700, whiteSpace: "nowrap", "&:hover": { bgcolor: "neutral.50" } };

export default function MapAreaToolbar({ area, onAreaChange, drawing, onStartDrawing, onCancelDrawing, count }) {
    const { t } = useTranslation();
    // Arabic: the style plugin mirrors left / right, so the sides are given mirrored
    // to keep the buttons on the left of the map controls (always on the right).
    const rtl = useTheme().direction === "rtl";
    const [locating, setLocating] = useState(false);
    const [error, setError] = useState("");
    const [menu, setMenu] = useState(null);
    const radius = area?.type === "circle" ? area.radiusKm : 5;

    const nearMe = (radiusKm) => {
        setMenu(null);
        setError("");
        if (area?.type === "circle") {
            onAreaChange({ ...area, radiusKm });
            return;
        }
        if (!navigator.geolocation) {
            setError(t("mapArea.noGeolocation", "Your browser cannot give your position."));
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setLocating(false);
                onAreaChange({ type: "circle", center: [position.coords.longitude, position.coords.latitude], radiusKm });
            },
            () => {
                setLocating(false);
                setError(t("mapArea.locationDenied", "Allow the location in your browser to search near you."));
            },
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
    };

    return (
        <Box sx={{ position: "absolute", top: 12, left: rtl ? 56 : 12, right: rtl ? 12 : 56, zIndex: 3, pointerEvents: "none" }}>
            <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
                {drawing ? (
                    <Paper elevation={3} sx={{ p: 1.25, pl: 2, borderRadius: 2, pointerEvents: "auto", display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
                        <GestureRoundedIcon color="primary" />
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {t("mapArea.drawHint", "Press and draw around the place you want, then release.")}
                        </Typography>
                        <Button size="small" onClick={onCancelDrawing}>
                            {t("mapArea.cancel", "Cancel")}
                        </Button>
                    </Paper>
                ) : (
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", pointerEvents: "auto" }}>
                        <Button variant="outlined" size="small" startIcon={<GestureRoundedIcon />} onClick={onStartDrawing} sx={buttonSx}>
                            {area?.type === "polygon" ? t("mapArea.redraw", "Draw again") : t("mapArea.draw", "Draw an area")}
                        </Button>
                        <ButtonGroup variant="outlined" size="small" sx={{ bgcolor: "background.paper" }}>
                            <Button
                                startIcon={locating ? <CircularProgress size={16} /> : <MyLocationRoundedIcon />}
                                disabled={locating}
                                onClick={() => nearMe(radius)}
                                sx={buttonSx}
                                color={area?.type === "circle" ? "primary" : "inherit"}
                            >
                                {area?.type === "circle" ? t("mapArea.nearMeKm", "Near me · {{km}} km", { km: radius }) : t("mapArea.nearMe", "Near me")}
                            </Button>
                            <Button aria-label={t("mapArea.distance", "Distance")} onClick={(event) => setMenu(event.currentTarget)} sx={{ ...buttonSx, px: 0.5, minWidth: 32 }}>
                                <ExpandMoreRoundedIcon fontSize="small" />
                            </Button>
                        </ButtonGroup>
                        {area && (
                            <Button variant="contained" color="inherit" size="small" startIcon={<CloseRoundedIcon />} onClick={() => onAreaChange(null)} sx={{ ...buttonSx, bgcolor: "#111827", color: "#fff", "&:hover": { bgcolor: "#1F2937" } }}>
                                {t("mapArea.clear", "Clear the area")}
                                {typeof count === "number" ? ` (${count})` : ""}
                            </Button>
                        )}
                    </Stack>
                )}
                {error && (
                    <Alert severity="warning" onClose={() => setError("")} sx={{ pointerEvents: "auto", py: 0 }}>
                        {error}
                    </Alert>
                )}
            </Stack>
            <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
                {NEAR_ME_RADII.map((km) => (
                    <MenuItem key={km} selected={area?.type === "circle" && area.radiusKm === km} onClick={() => nearMe(km)}>
                        {t("mapArea.withinKm", "Within {{km}} km", { km })}
                    </MenuItem>
                ))}
            </Menu>
        </Box>
    );
}
