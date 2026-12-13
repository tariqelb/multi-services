// src/Apps/Driver/List/TaxiMapPage.jsx
//
// /driver/map — the online taxis around you, live (refreshed every 30 s).
// Positions are approximate (~1 km, never the exact place of a driver).
// A tap on a taxi: name, taxi, rating, about how far, "Ask this driver"
// (the request goes to that driver only) and his profile.
// Around: my position ("Near me", 3 to 20 km) or a city.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Paper, Stack, TextField, Typography } from "@mui/material";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import moroccanCities from "../../../data/moroccanCities";
import { cityCenter } from "../../../data/moroccoCityCenters";
import { circleRing } from "../../../Components/MapArea/areaGeometry";
import DriverAvatar from "../Components/DriverAvatar";
import RatingLine from "../Components/RatingLine";
import { MAPTILER_API_KEY, MOROCCO, STYLE_URL, dotElement, maplibregl, taxiElement } from "../Components/taxiMapBase";
import { carText, currentPosition, fullName, langOf } from "../driverFormat";

const RADII = [3, 5, 10, 20];
const REFRESH_MS = 30000;

/** Taxis rounded to the same point are spread around it (in pixels), so each one can be tapped. */
function spread(drivers) {
    const seen = new Map();
    return drivers.map((driver) => {
        const key = `${driver.area?.lat},${driver.area?.lng}`;
        const index = seen.get(key) || 0;
        seen.set(key, index + 1);
        if (!index) return { driver, point: driver.area, offset: [0, 0] };
        const ring = Math.ceil(index / 6);
        const angle = (index % 6) * (Math.PI / 3) + ring * 0.5;
        const radius = 40 * ring;
        return { driver, point: driver.area, offset: [Math.round(radius * Math.cos(angle)), Math.round(radius * Math.sin(angle))] };
    });
}

function popupContent(driver, { t, onAsk, onProfile }) {
    const box = document.createElement("div");
    box.style.cssText = "min-width:190px;max-width:240px;font-family:inherit;";
    const name = document.createElement("div");
    name.style.cssText = "font-weight:800;font-size:15px;";
    name.textContent = fullName(driver);
    const meta = document.createElement("div");
    meta.style.cssText = "font-size:12px;color:#475569;margin-top:2px;";
    meta.textContent = [
        carText(t, driver.car),
        driver.taxiNumber ? `N° ${driver.taxiNumber}` : "",
        driver.rating?.count ? `★ ${Number(driver.rating.average).toFixed(1)} (${driver.rating.count})` : t("driverApp.card.new", "New"),
    ]
        .filter(Boolean)
        .join(" · ");
    const distance = document.createElement("div");
    distance.style.cssText = "font-size:12px;font-weight:700;color:#166534;margin-top:4px;";
    distance.textContent = driver.approxDistanceKm != null ? t("driverApp.map.about", "About {{km}} km from you", { km: driver.approxDistanceKm }) : t("driverApp.online", "Online");
    const ask = document.createElement("button");
    ask.type = "button";
    ask.style.cssText = "margin-top:8px;width:100%;border:0;border-radius:8px;background:#FACC15;color:#111827;font-weight:800;padding:8px;cursor:pointer;";
    ask.textContent = t("driverApp.details.ask", "Ask this driver");
    ask.addEventListener("click", onAsk);
    const profile = document.createElement("button");
    profile.type = "button";
    profile.style.cssText = "margin-top:6px;width:100%;border:1px solid var(--ms-CBD5E1);border-radius:8px;background:#fff;color:#1E293B;font-weight:700;padding:6px;cursor:pointer;";
    profile.textContent = t("driverApp.map.profile", "See his profile");
    profile.addEventListener("click", onProfile);
    box.append(name, meta, distance);
    if (!driver.isMe) box.append(ask);
    box.append(profile);
    return box;
}

export default function TaxiMapPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const isRtl = i18n.dir?.() === "rtl";
    const navigate = useNavigate();
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const markersRef = useRef([]);
    const [ready, setReady] = useState(false);
    const [mapError, setMapError] = useState(MAPTILER_API_KEY ? "" : "missingKey");

    const [me, setMe] = useState(null); // my position
    const [city, setCity] = useState("");
    const [radius, setRadius] = useState(5);
    const [locating, setLocating] = useState(true);
    const [locateFailed, setLocateFailed] = useState(false);
    const [drivers, setDrivers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [updatedAt, setUpdatedAt] = useState(null);

    // My position, once (the page asks the browser).
    const locate = useCallback(async () => {
        setLocating(true);
        const point = await currentPosition({ timeout: 10000 });
        setLocating(false);
        if (point) {
            setMe(point);
            setCity("");
            setLocateFailed(false);
        } else {
            setLocateFailed(true);
        }
    }, []);

    useEffect(() => {
        (async () => {
            await locate();
        })();
    }, [locate]);

    const params = useMemo(() => (me ? { lat: me.lat, lng: me.lng, radius } : city ? { city } : null), [me, city, radius]);

    const load = useCallback(async () => {
        if (!params) return;
        try {
            setLoading(true);
            const { data } = await axiosInstance.get("/driver/drivers/map", { params });
            setDrivers(data.drivers || []);
            setUpdatedAt(new Date());
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.map.loadFailed", "Unable to load the taxis around you."));
        } finally {
            setLoading(false);
        }
    }, [params, t]);

    useEffect(() => {
        (async () => {
            await load();
        })();
        const timer = setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
        return () => clearInterval(timer);
    }, [load]);

    // Map (once)
    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current) return undefined;
        let map;
        try {
            map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: [MOROCCO.lng, MOROCCO.lat], zoom: 5, cooperativeGestures: true });
        } catch (initError) {
            console.error("Taxi map:", initError);
            queueMicrotask(() => setMapError("failed"));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        map.on("load", () => {
            map.addSource("taxi-radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
            map.addLayer({ id: "taxi-radius-fill", type: "fill", source: "taxi-radius", paint: { "fill-color": "#2563EB", "fill-opacity": 0.06 } });
            map.addLayer({ id: "taxi-radius-line", type: "line", source: "taxi-radius", paint: { "line-color": "#2563EB", "line-width": 1.5, "line-dasharray": [2, 2] } });
            setReady(true);
        });
        return () => {
            map.remove();
            mapRef.current = null;
            setReady(false);
        };
    }, [isRtl]);

    // Where the map looks: my circle, or the city.
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return;
        const source = map.getSource("taxi-radius");
        if (me) {
            const ring = circleRing([me.lng, me.lat], radius);
            source?.setData({ type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: {} });
            const lngs = ring.map((point) => point[0]);
            const lats = ring.map((point) => point[1]);
            map.fitBounds(
                [
                    [Math.min(...lngs), Math.min(...lats)],
                    [Math.max(...lngs), Math.max(...lats)],
                ],
                { padding: 30, duration: 600 }
            );
        } else {
            source?.setData({ type: "FeatureCollection", features: [] });
            const center = cityCenter(city);
            if (center) map.easeTo({ center: [center.lng, center.lat], zoom: 12, duration: 600 });
        }
    }, [ready, me, radius, city]);

    // Markers
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return undefined;
        markersRef.current.forEach((marker) => marker.remove());
        markersRef.current = [];
        // Me first: the taxis stay on top.
        if (me) markersRef.current.push(new maplibregl.Marker({ element: dotElement("#2563EB", t("driverApp.requests.you", "You"), 18) }).setLngLat([me.lng, me.lat]).addTo(map));
        spread(drivers.filter((driver) => driver.area)).forEach(({ driver, point, offset }) => {
            const popup = new maplibregl.Popup({ offset: { top: [offset[0], offset[1] + 22], bottom: [offset[0], offset[1] - 22], left: [offset[0] + 22, offset[1]], right: [offset[0] - 22, offset[1]], center: offset, "top-left": offset, "top-right": offset, "bottom-left": offset, "bottom-right": offset }, maxWidth: "260px" }).setDOMContent(
                popupContent(driver, {
                    t,
                    onAsk: () => navigate(`/driver/request?driver=${driver.id}`),
                    onProfile: () => navigate(`/driver/${driver.id}`),
                })
            );
            const marker = new maplibregl.Marker({ element: taxiElement(fullName(driver), driver.isMe ? 30 : 36), offset }).setLngLat([point.lng, point.lat]).setPopup(popup).addTo(map);
            markersRef.current.push(marker);
        });
        return undefined;
    }, [ready, drivers, me, t, navigate]);

    const cityOption = moroccanCities.find((item) => item.en === city) || null;
    const others = drivers.filter((driver) => !driver.isMe);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <PageHeader
                icon={<LocalTaxiRoundedIcon />}
                title={t("driverApp.map.title", "Taxis around you")}
                subtitle={t("driverApp.map.subtitle", "Online taxi drivers near you, live. Tap a taxi to ask that driver directly.")}
                action={<Chip color="success" variant="outlined" sx={{ fontWeight: 700 }} label={t("driverApp.map.count", "{{count}} online", { count: others.length })} />}
            />

            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "16px", mb: 2 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} useFlexGap sx={{ alignItems: { md: "center" }, flexWrap: "wrap" }}>
                    <Button variant={me ? "contained" : "outlined"} startIcon={locating ? <CircularProgress size={16} color="inherit" /> : <MyLocationRoundedIcon />} onClick={locate} disabled={locating}>
                        {t("mapArea.nearMe", "Near me")}
                    </Button>
                    {me && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {RADII.map((km) => (
                                <Chip key={km} clickable label={`${km} km`} color={radius === km ? "primary" : "default"} variant={radius === km ? "filled" : "outlined"} onClick={() => setRadius(km)} />
                            ))}
                        </Stack>
                    )}
                    <Autocomplete
                        size="small"
                        sx={{ minWidth: 220, flex: { md: 1 }, maxWidth: { md: 320 } }}
                        options={moroccanCities}
                        value={cityOption}
                        onChange={(_, option) => {
                            setCity(option?.en || "");
                            if (option) setMe(null);
                        }}
                        getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                        isOptionEqualToValue={(option, other) => option.en === other.en}
                        renderInput={(props) => <TextField {...props} label={t("driverApp.map.orCity", "Or choose a city")} />}
                    />
                    <Box sx={{ flex: 1 }} />
                    <Button size="small" startIcon={loading ? <CircularProgress size={14} /> : <RefreshRoundedIcon />} onClick={load} disabled={!params || loading}>
                        {updatedAt ? t("driverApp.map.updated", "Updated {{time}}", { time: updatedAt.toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" }) }) : t("driverApp.map.refresh", "Refresh")}
                    </Button>
                </Stack>
                {locateFailed && !city && (
                    <Alert severity="info" sx={{ mt: 1.5 }}>
                        {t("driverApp.map.locateFailed", "Your position is not available: allow the location in your browser or choose a city.")}
                    </Alert>
                )}
            </Paper>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {mapError ? (
                <Alert severity="info">{t("searchMap.missingKey", "The map is not configured (VITE_MAPTILER_API_KEY).")}</Alert>
            ) : (
                <Box sx={{ position: "relative", height: { xs: "60vh", md: 520 }, minHeight: 360, borderRadius: "16px", overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "neutral.200" }}>
                    <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
                    {ready && params && !loading && !others.length && (
                        <Box sx={{ position: "absolute", left: "50%", top: 14, transform: "translateX(-50%)", bgcolor: "background.paper", borderRadius: 2, boxShadow: 3, px: 2, py: 1, maxWidth: "88%", textAlign: "center", zIndex: 2 }}>
                            <Typography sx={{ fontWeight: 700 }}>{t("driverApp.map.none", "No taxi online here right now.")}</Typography>
                            <Button size="small" startIcon={<NearMeRoundedIcon />} onClick={() => navigate("/driver/request")}>
                                {t("driverApp.map.askAll", "Ask for a taxi: drivers of your city are told")}
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.75 }}>
                {t("driverApp.map.privacy", "Positions are approximate (about 1 km) to protect the drivers. Only drivers who are online and shared their position appear.")}
            </Typography>

            {others.length > 0 && (
                <Stack spacing={1.25} sx={{ mt: 2.5 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("driverApp.map.listTitle", "Nearest first")}</Typography>
                    {others.slice(0, 20).map((driver) => (
                        <Paper key={driver.id} variant="outlined" sx={{ p: 1.5, borderRadius: "14px" }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <DriverAvatar person={driver} size={44} online />
                                <Box sx={{ flex: 1, minWidth: 0, cursor: "pointer" }} onClick={() => navigate(`/driver/${driver.id}`)}>
                                    <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(driver)}</Typography>
                                    <RatingLine rating={driver.rating} rides={driver.completedRides} />
                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">
                                        {[carText(t, driver.car), driver.approxDistanceKm != null ? t("driverApp.map.about", "About {{km}} km from you", { km: driver.approxDistanceKm }) : ""].filter(Boolean).join(" · ")}
                                    </Typography>
                                </Box>
                                <Button
                                    variant="contained"
                                    size="small"
                                    startIcon={<NearMeRoundedIcon />}
                                    onClick={() => navigate(`/driver/request?driver=${driver.id}`)}
                                    sx={{ bgcolor: "#FACC15", color: "#111827", fontWeight: 800, flexShrink: 0, "&:hover": { bgcolor: "#EAB308" } }}
                                >
                                    {t("driverApp.map.ask", "Ask")}
                                </Button>
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            )}
        </Box>
    );
}
