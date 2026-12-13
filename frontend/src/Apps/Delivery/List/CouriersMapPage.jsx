// src/Apps/Delivery/List/CouriersMapPage.jsx
//
// /delivery-man/map — the available delivery men around you (refreshed every
// 30 s). With your permission the page uses your position (only in your
// browser, never saved) to centre the map and sort by distance; delivery men
// who share theirs appear on a point rounded to ~1 km, never their exact place.
// Those who do not share it, and everyone when you choose a city, appear at
// their working city (lighter markers). A tap: name, vehicle, prices, about
// how far, "Ask him" (the request goes to him only) and his profile.
// API: GET /api/courier/couriers/map?lat&lng&radius&city&service

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import moroccanCities from "../../../data/moroccanCities";
import { cityCenter } from "../../../data/moroccoCityCenters";
import { circleRing } from "../../../Components/MapArea/areaGeometry";
import { MAPTILER_API_KEY, MOROCCO, STYLE_URL, dotElement, maplibregl } from "../../../Components/Places/mapBase";
import { currentPosition } from "../../../Components/Places/placeUtils";
import CourierAvatar from "../Components/CourierAvatar";
import RatingLine from "../Components/RatingLine";
import { SERVICES, fullName, hoursText, langOf, nearestCity, priceText, serviceLabel, vehicleLabel } from "../courierFormat";

const RADII = [3, 5, 8, 15];
const REFRESH_MS = 30000;

/** Marker: a pink round badge with the delivery rider; lighter when placed by his city. */
function courierElement(label, { approximate = false, size = 36 } = {}) {
    const element = document.createElement("div");
    element.style.cssText = `width:${size}px;height:${size}px;border-radius:50%;background:${approximate ? "#FBCFE8" : "#DB2777"};border:3px solid ${approximate ? "#DB2777" : "#fff"};display:grid;place-items:center;font-size:${Math.round(size / 2)}px;box-shadow:0 4px 10px rgba(15,23,42,.35);cursor:pointer;`;
    element.textContent = "🛵";
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}

/**
 * Where each delivery man is drawn: his rounded area, or around his city
 * centre; the ones on the same point are spread (in pixels) so each can be tapped.
 */
function placeCouriers(couriers) {
    const seen = new Map();
    return couriers
        .map((courier) => {
            const point = courier.area || cityCenter(courier.baseCity);
            if (!point) return null;
            const key = `${point.lat},${point.lng}`;
            const index = seen.get(key) || 0;
            seen.set(key, index + 1);
            const ring = Math.ceil(index / 6);
            const angle = (index % 6) * (Math.PI / 3) + ring * 0.5;
            const radius = index ? 40 * ring : 0;
            return { courier, point, approximate: !courier.area, offset: [Math.round(radius * Math.cos(angle)), Math.round(radius * Math.sin(angle))] };
        })
        .filter(Boolean);
}

function popupContent(courier, { t, lang, onAsk, onProfile }) {
    const box = document.createElement("div");
    box.style.cssText = "min-width:200px;max-width:250px;font-family:inherit;";
    const name = document.createElement("div");
    name.style.cssText = "font-weight:800;font-size:15px;";
    name.textContent = fullName(courier);
    const meta = document.createElement("div");
    meta.style.cssText = "font-size:12px;color:#475569;margin-top:2px;";
    meta.textContent = [vehicleLabel(t, courier.vehicle?.type), courier.rating?.count ? `★ ${Number(courier.rating.average).toFixed(1)} (${courier.rating.count})` : t("deliveryApp.rating.new", "New")].join(" · ");
    const price = document.createElement("div");
    price.style.cssText = "font-size:13px;font-weight:800;color:#BE185D;margin-top:4px;";
    price.textContent = priceText(t, courier, lang);
    const distance = document.createElement("div");
    distance.style.cssText = "font-size:12px;font-weight:700;color:#166534;margin-top:2px;";
    distance.textContent = courier.approxDistanceKm != null ? t("deliveryApp.map.about", "About {{km}} km from you", { km: courier.approxDistanceKm }) : t("deliveryApp.map.byCity", "Works in this city (position not shared)");
    const ask = document.createElement("button");
    ask.type = "button";
    ask.style.cssText = "margin-top:8px;width:100%;border:0;border-radius:8px;background:#DB2777;color:#fff;font-weight:800;padding:8px;cursor:pointer;";
    ask.textContent = t("deliveryApp.map.ask", "Ask him");
    ask.addEventListener("click", onAsk);
    const profile = document.createElement("button");
    profile.type = "button";
    profile.style.cssText = "margin-top:6px;width:100%;border:1px solid var(--ms-CBD5E1);border-radius:8px;background:#fff;color:#1E293B;font-weight:700;padding:6px;cursor:pointer;";
    profile.textContent = t("deliveryApp.map.profile", "See his profile");
    profile.addEventListener("click", onProfile);
    box.append(name, meta, price, distance);
    if (!courier.isMe) box.append(ask);
    box.append(profile);
    return box;
}

export default function CouriersMapPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const isRtl = i18n.dir?.() === "rtl";
    const navigate = useNavigate();
    const [search] = useSearchParams();
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const markersRef = useRef([]);
    const [ready, setReady] = useState(false);
    const [mapError, setMapError] = useState(MAPTILER_API_KEY ? "" : "missingKey");

    const [me, setMe] = useState(null); // my position (this browser only)
    const [city, setCity] = useState(search.get("city") || "");
    const [radius, setRadius] = useState(5);
    const [service, setService] = useState("");
    const [locating, setLocating] = useState(!search.get("city"));
    const [locateFailed, setLocateFailed] = useState(false);
    const [couriers, setCouriers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [updatedAt, setUpdatedAt] = useState(null);

    const locate = useCallback(async () => {
        setLocating(true);
        const point = await currentPosition({ timeout: 10000 });
        setLocating(false);
        if (point) {
            setMe(point);
            setCity(nearestCity(point));
            setLocateFailed(false);
        } else {
            setLocateFailed(true);
        }
    }, []);

    // Ask for the position once, unless the page was opened on a city.
    useEffect(() => {
        if (search.get("city")) return;
        (async () => {
            await locate();
        })();
    }, [locate, search]);

    const params = useMemo(() => {
        if (!me && !city) return null;
        return { ...(me ? { lat: me.lat, lng: me.lng, radius } : {}), ...(city ? { city } : {}), ...(service ? { service } : {}) };
    }, [me, city, radius, service]);

    const load = useCallback(async () => {
        if (!params) return;
        try {
            setLoading(true);
            const { data } = await axiosInstance.get("/courier/couriers/map", { params });
            setCouriers(data.couriers || []);
            setUpdatedAt(new Date());
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("deliveryApp.map.loadFailed", "Unable to load the delivery men around you."));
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

    // The map (once)
    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current) return undefined;
        let map;
        try {
            map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: [MOROCCO.lng, MOROCCO.lat], zoom: 5, cooperativeGestures: true });
        } catch (initError) {
            console.error("Delivery map:", initError);
            queueMicrotask(() => setMapError("failed"));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        map.on("load", () => {
            map.addSource("courier-radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
            map.addLayer({ id: "courier-radius-fill", type: "fill", source: "courier-radius", paint: { "fill-color": "#DB2777", "fill-opacity": 0.05 } });
            map.addLayer({ id: "courier-radius-line", type: "line", source: "courier-radius", paint: { "line-color": "#DB2777", "line-width": 1.5, "line-dasharray": [2, 2] } });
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
        const source = map.getSource("courier-radius");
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
        if (me) markersRef.current.push(new maplibregl.Marker({ element: dotElement("#2563EB", t("deliveryApp.map.you", "You"), 18) }).setLngLat([me.lng, me.lat]).addTo(map));
        placeCouriers(couriers).forEach(({ courier, point, approximate, offset }) => {
            const popup = new maplibregl.Popup({ offset: { top: [offset[0], offset[1] + 22], bottom: [offset[0], offset[1] - 22], left: [offset[0] + 22, offset[1]], right: [offset[0] - 22, offset[1]], center: offset, "top-left": offset, "top-right": offset, "bottom-left": offset, "bottom-right": offset }, maxWidth: "270px" }).setDOMContent(
                popupContent(courier, { t, lang, onAsk: () => navigate(`/delivery-man/request?courier=${courier.id}`), onProfile: () => navigate(`/delivery-man/${courier.id}`) })
            );
            const marker = new maplibregl.Marker({ element: courierElement(fullName(courier), { approximate, size: courier.isMe ? 30 : 36 }), offset }).setLngLat([point.lng, point.lat]).setPopup(popup).addTo(map);
            markersRef.current.push(marker);
        });
        return undefined;
    }, [ready, couriers, me, t, lang, navigate]);

    const cityOption = moroccanCities.find((item) => item.en === city) || null;
    const others = couriers.filter((courier) => !courier.isMe);
    const located = others.filter((courier) => courier.area).length;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <PageHeader
                icon={<TravelExploreRoundedIcon />}
                title={t("deliveryApp.map.title", "Delivery men around you")}
                subtitle={t("deliveryApp.map.subtitle", "Available delivery men near you, live. Tap one to see his prices and ask him directly.")}
                action={<Chip color="secondary" variant="outlined" sx={{ fontWeight: 700 }} label={t("deliveryApp.map.count", "{{count}} available", { count: others.length })} />}
            />

            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "16px", mb: 2 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} useFlexGap sx={{ alignItems: { md: "center" }, flexWrap: "wrap" }}>
                    <Button variant={me ? "contained" : "outlined"} color="secondary" startIcon={locating ? <CircularProgress size={16} color="inherit" /> : <MyLocationRoundedIcon />} onClick={locate} disabled={locating}>
                        {t("mapArea.nearMe", "Near me")}
                    </Button>
                    {me && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {RADII.map((km) => (
                                <Chip key={km} clickable label={`${km} km`} color={radius === km ? "secondary" : "default"} variant={radius === km ? "filled" : "outlined"} onClick={() => setRadius(km)} />
                            ))}
                        </Stack>
                    )}
                    <Autocomplete
                        size="small"
                        sx={{ minWidth: 200, flex: { md: 1 }, maxWidth: { md: 280 } }}
                        options={moroccanCities}
                        value={cityOption}
                        onChange={(_, option) => {
                            setCity(option?.en || "");
                            if (option) setMe(null);
                        }}
                        getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                        isOptionEqualToValue={(option, other) => option.en === other.en}
                        renderInput={(props) => <TextField {...props} label={me ? t("deliveryApp.map.yourCity", "Your city") : t("deliveryApp.map.orCity", "Or choose a city")} />}
                    />
                    <TextField select size="small" label={t("deliveryApp.list.service", "To deliver")} value={service} onChange={(event) => setService(event.target.value)} sx={{ minWidth: 170 }}>
                        <MenuItem value="">{t("deliveryApp.list.any", "Any")}</MenuItem>
                        {SERVICES.filter((item) => item.value !== "other").map((item) => (
                            <MenuItem key={item.value} value={item.value}>{serviceLabel(t, item.value)}</MenuItem>
                        ))}
                    </TextField>
                    <Box sx={{ flex: 1 }} />
                    <Button size="small" startIcon={loading ? <CircularProgress size={14} /> : <RefreshRoundedIcon />} onClick={load} disabled={!params || loading}>
                        {updatedAt ? t("deliveryApp.map.updated", "Updated {{time}}", { time: updatedAt.toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" }) }) : t("deliveryApp.map.refresh", "Refresh")}
                    </Button>
                </Stack>
                {locateFailed && !city && (
                    <Alert severity="info" sx={{ mt: 1.5 }}>
                        {t("deliveryApp.map.locateFailed", "Your position is not available: allow the location in your browser, or choose a city to see its delivery men.")}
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
                            <Typography sx={{ fontWeight: 700 }}>{t("deliveryApp.map.none", "No delivery man available here right now.")}</Typography>
                            <Button size="small" color="secondary" startIcon={<NearMeRoundedIcon />} onClick={() => navigate("/delivery-man/request")}>
                                {t("deliveryApp.map.askAll", "Post your delivery: the delivery men of your city are told")}
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.75 }}>
                {t("deliveryApp.map.privacy", "Positions are approximate (about 1 km) and only shown while a delivery man is available. Light markers: placed at his city (he does not share his position). Your own position stays in your browser.")}
                {located < others.length && others.length ? ` ${t("deliveryApp.map.located", "{{count}} with a shared position.", { count: located })}` : ""}
            </Typography>

            {others.length > 0 && (
                <Stack spacing={1.25} sx={{ mt: 2.5 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>{me ? t("deliveryApp.map.listTitle", "Nearest first") : t("deliveryApp.map.listCity", "Available in this city")}</Typography>
                    {others.slice(0, 30).map((courier) => (
                        <Paper key={courier.id} variant="outlined" sx={{ p: 1.5, borderRadius: "14px" }}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <CourierAvatar person={courier} size={44} online />
                                <Box sx={{ flex: 1, minWidth: 0, cursor: "pointer" }} onClick={() => navigate(`/delivery-man/${courier.id}`)}>
                                    <Typography sx={{ fontWeight: 800 }} noWrap>{fullName(courier)}</Typography>
                                    <RatingLine rating={courier.rating} rides={courier.completedJobs} />
                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">
                                        {[vehicleLabel(t, courier.vehicle?.type), priceText(t, courier, lang), courier.approxDistanceKm != null ? t("deliveryApp.map.about", "About {{km}} km from you", { km: courier.approxDistanceKm }) : hoursText(t, courier)].filter(Boolean).join(" · ")}
                                    </Typography>
                                </Box>
                                <Button variant="contained" color="secondary" size="small" startIcon={<NearMeRoundedIcon />} onClick={() => navigate(`/delivery-man/request?courier=${courier.id}`)} sx={{ fontWeight: 800, flexShrink: 0 }}>
                                    {t("deliveryApp.map.askShort", "Ask")}
                                </Button>
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            )}
        </Box>
    );
}
