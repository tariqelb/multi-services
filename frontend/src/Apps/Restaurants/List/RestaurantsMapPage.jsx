// src/Apps/Restaurants/List/RestaurantsMapPage.jsx
//
// /restaurants/map — snacks and restaurants on the map. With your permission
// the page uses your position (only in your browser, never saved) to centre
// the map and sort by distance; or choose a city. Search by name or dish.
// A tap: name, cuisines, address, open now, rating, "See the menu".
// API: GET /api/restaurant/restaurants/map?lat&lng&radius&city&q&cuisine&mode&openNow

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, IconButton, InputAdornment, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import moroccanCities from "../../../data/moroccanCities";
import { cityCenter } from "../../../data/moroccoCityCenters";
import { circleRing } from "../../../Components/MapArea/areaGeometry";
import { MAPTILER_API_KEY, MOROCCO, STYLE_URL, dotElement, maplibregl } from "../../../Components/Places/mapBase";
import { currentPosition } from "../../../Components/Places/placeUtils";
import RestaurantLogo from "../Components/RestaurantLogo";
import RatingLine from "../Components/RatingLine";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import { COLOR, CUISINES, cityName, cuisineLabel, filledSx, langOf, outlinedSx } from "../restaurantFormat";

const RADII = [2, 5, 10, 20];

function markerElement(label) {
    const element = document.createElement("div");
    element.style.cssText = `width:34px;height:34px;border-radius:10px;background:${COLOR};border:3px solid var(--ms-FFFFFF);display:grid;place-items:center;color:#fff;font-weight:900;font-size:13px;box-shadow:0 4px 10px rgba(15,23,42,.35);cursor:pointer;`;
    element.textContent = String(label || "?").trim().charAt(0).toUpperCase();
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}

function popupContent(marker, { t, lang, onPage }) {
    const { restaurant } = marker;
    const box = document.createElement("div");
    box.style.cssText = "min-width:200px;max-width:250px;font-family:inherit;";
    const name = document.createElement("div");
    name.style.cssText = "font-weight:800;font-size:15px;";
    name.textContent = restaurant.name;
    const meta = document.createElement("div");
    meta.style.cssText = `font-size:12px;color:${COLOR};font-weight:700;margin-top:2px;`;
    meta.textContent = (restaurant.cuisines || []).slice(0, 3).map((item) => cuisineLabel(t, item)).join(" · ");
    const place = document.createElement("div");
    place.style.cssText = "font-size:12px;color:#475569;margin-top:4px;";
    place.textContent = [restaurant.address, cityName(restaurant.city, lang)].filter(Boolean).join(", ");
    const extra = document.createElement("div");
    extra.style.cssText = "font-size:12px;font-weight:700;margin-top:4px;";
    extra.style.color = restaurant.openNow ? "#15803D" : "#64748B";
    extra.textContent = [restaurant.openNow === true ? t("business.hours.openNow", "Open now") : restaurant.openNow === false ? t("business.hours.closedNow", "Closed now") : "", marker.distanceKm != null ? t("restaurantApp.map.km", "{{km}} km", { km: marker.distanceKm }) : ""].filter(Boolean).join(" · ");
    const page = document.createElement("button");
    page.type = "button";
    page.style.cssText = `margin-top:8px;width:100%;border:0;border-radius:8px;background:${COLOR};color:#fff;font-weight:800;padding:8px;cursor:pointer;`;
    page.textContent = t("restaurantApp.map.page", "See the menu");
    page.addEventListener("click", onPage);
    const services = document.createElement("div");
    services.style.cssText = "font-size:12px;color:#1E293B;margin-top:4px;";
    services.textContent = restaurant.rating?.count ? `★ ${Number(restaurant.rating.average).toFixed(1)} (${restaurant.rating.count})` : "";
    box.append(name, meta, place, services, extra, page);
    return box;
}

export default function RestaurantsMapPage() {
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

    const [me, setMe] = useState(null);
    const [city, setCity] = useState(search.get("city") || "");
    const [radius, setRadius] = useState(5);
    const [category, setCategory] = useState(search.get("cuisine") || "");
    const [openNow, setOpenNow] = useState(false);
    const [q, setQ] = useState(search.get("q") || "");
    const [qInput, setQInput] = useState(search.get("q") || "");
    const [locating, setLocating] = useState(false);
    const [locateFailed, setLocateFailed] = useState(false);
    const [markers, setMarkers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const locate = useCallback(async () => {
        setLocating(true);
        const point = await currentPosition({ timeout: 10000 });
        setLocating(false);
        if (point) {
            setMe(point);
            setLocateFailed(false);
        } else {
            setLocateFailed(true);
        }
    }, []);

    useEffect(() => {
        if (search.get("city")) return;
        (async () => {
            await locate();
        })();
    }, [locate, search]);

    const params = useMemo(() => {
        if (!me && !city) return null;
        return { ...(me ? { lat: me.lat, lng: me.lng, radius } : { city }), ...(category ? { cuisine: category } : {}), ...(openNow ? { openNow: "true" } : {}), ...(q ? { q } : {}) };
    }, [me, city, radius, category, openNow, q]);

    useEffect(() => {
        if (!params) return undefined;
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                const { data } = await axiosInstance.get("/restaurant/restaurants/map", { params });
                if (!cancelled) {
                    setMarkers(data.markers || []);
                    setError("");
                }
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("restaurantApp.map.loadFailed", "Unable to load the map."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [params, t]);

    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current) return undefined;
        let map;
        try {
            map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: [MOROCCO.lng, MOROCCO.lat], zoom: 5, cooperativeGestures: true });
        } catch (initError) {
            console.error("Restaurants map:", initError);
            queueMicrotask(() => setMapError("failed"));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        map.on("load", () => {
            map.addSource("restaurant-radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
            map.addLayer({ id: "restaurant-radius-fill", type: "fill", source: "restaurant-radius", paint: { "fill-color": COLOR, "fill-opacity": 0.05 } });
            map.addLayer({ id: "restaurant-radius-line", type: "line", source: "restaurant-radius", paint: { "line-color": COLOR, "line-width": 1.5, "line-dasharray": [2, 2] } });
            setReady(true);
        });
        return () => {
            map.remove();
            mapRef.current = null;
            setReady(false);
        };
    }, [isRtl]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return;
        const source = map.getSource("restaurant-radius");
        if (me) {
            const ring = circleRing([me.lng, me.lat], radius);
            source?.setData({ type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: {} });
            const lngs = ring.map((point) => point[0]);
            const lats = ring.map((point) => point[1]);
            map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 30, duration: 600 });
        } else {
            source?.setData({ type: "FeatureCollection", features: [] });
            const center = cityCenter(city);
            if (center) map.easeTo({ center: [center.lng, center.lat], zoom: 12, duration: 600 });
        }
    }, [ready, me, radius, city]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return undefined;
        markersRef.current.forEach((marker) => marker.remove());
        markersRef.current = [];
        if (me) markersRef.current.push(new maplibregl.Marker({ element: dotElement("#2563EB", t("restaurantApp.map.you", "You"), 18) }).setLngLat([me.lng, me.lat]).addTo(map));
        markers.forEach((item) => {
            const popup = new maplibregl.Popup({ offset: 22, maxWidth: "270px" }).setDOMContent(
                popupContent(item, { t, lang, onPage: () => navigate(`/restaurants/${item.restaurant.id}`) })
            );
            markersRef.current.push(new maplibregl.Marker({ element: markerElement(item.restaurant.name) }).setLngLat([item.lng, item.lat]).setPopup(popup).addTo(map));
        });
        return undefined;
    }, [ready, markers, me, t, lang, navigate]);

    const cityOption = moroccanCities.find((item) => item.en === city) || null;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <PageHeader
                icon={<TravelExploreRoundedIcon />}
                title={t("restaurantApp.map.title", "Restaurants on the map")}
                subtitle={t("restaurantApp.map.subtitle", "Snacks, restaurants and cafés near you. Search by name or dish, then tap one to see its menu and contact it.")}
                action={<Chip variant="outlined" sx={{ fontWeight: 700, color: COLOR, borderColor: COLOR }} label={t("restaurantApp.map.count", "{{count}} places", { count: markers.length })} />}
            />
            <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: "16px", mb: 2 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} useFlexGap sx={{ alignItems: { md: "center" }, flexWrap: "wrap" }}>
                    <Button variant={me ? "contained" : "outlined"} sx={me ? filledSx : outlinedSx} startIcon={locating ? <CircularProgress size={16} color="inherit" /> : <MyLocationRoundedIcon />} onClick={locate} disabled={locating}>
                        {t("mapArea.nearMe", "Near me")}
                    </Button>
                    {me && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {RADII.map((km) => (
                                <Chip key={km} clickable label={`${km} km`} variant={radius === km ? "filled" : "outlined"} onClick={() => setRadius(km)} sx={radius === km ? filledSx : undefined} />
                            ))}
                        </Stack>
                    )}
                    <Autocomplete
                        size="small"
                        sx={{ minWidth: 200, flex: { md: 1 }, maxWidth: { md: 260 } }}
                        options={moroccanCities}
                        value={cityOption}
                        onChange={(_, option) => {
                            setCity(option?.en || "");
                            if (option) setMe(null);
                        }}
                        getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                        isOptionEqualToValue={(option, other) => option.en === other.en}
                        renderInput={(props) => <TextField {...props} label={t("restaurantApp.map.orCity", "Or choose a city")} />}
                    />
                    <TextField
                        size="small"
                        value={qInput}
                        onChange={(event) => setQInput(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") setQ(qInput.trim());
                        }}
                        onBlur={() => setQ(qInput.trim())}
                        label={t("restaurantApp.map.search", "Name or dish")}
                        placeholder={t("restaurantApp.map.searchHint", "e.g. pizza, tacos")}
                        sx={{ minWidth: 200, flex: { md: 1 }, maxWidth: { md: 260 } }}
                        slotProps={{
                            htmlInput: { maxLength: 80 },
                            input: {
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton size="small" edge="end" aria-label={t("restaurantApp.list.search", "Search")} onClick={() => setQ(qInput.trim())}>
                                            <SearchRoundedIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                    <TextField select size="small" label={t("restaurantApp.list.cuisine", "Cuisine")} value={category} onChange={(event) => setCategory(event.target.value)} sx={{ minWidth: 200 }}>
                        <MenuItem value="">{t("restaurantApp.list.any", "Any")}</MenuItem>
                        {CUISINES.map((item) => (
                            <MenuItem key={item.value} value={item.value}>{cuisineLabel(t, item.value)}</MenuItem>
                        ))}
                    </TextField>
                    <Chip clickable label={t("business.hours.openNow", "Open now")} variant={openNow ? "filled" : "outlined"} onClick={() => setOpenNow(!openNow)} sx={openNow ? filledSx : undefined} />
                    {loading && <CircularProgress size={18} />}
                </Stack>
                {locateFailed && !city && <Alert severity="info" sx={{ mt: 1.5 }}>{t("restaurantApp.map.locateFailed", "Your position is not available: allow the location in your browser, or choose a city.")}</Alert>}
            </Paper>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {mapError ? (
                <Alert severity="info">{t("searchMap.missingKey", "The map is not configured (VITE_MAPTILER_API_KEY).")}</Alert>
            ) : (
                <Box sx={{ position: "relative", height: { xs: "60vh", md: 520 }, minHeight: 360, borderRadius: "16px", overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "neutral.200" }}>
                    <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
                    {ready && params && !loading && !markers.length && (
                        <Box sx={{ position: "absolute", left: "50%", top: 14, transform: "translateX(-50%)", bgcolor: "background.paper", borderRadius: 2, boxShadow: 3, px: 2, py: 1, maxWidth: "88%", textAlign: "center", zIndex: 2 }}>
                            <Typography sx={{ fontWeight: 700 }}>{t("restaurantApp.map.none", "No restaurant on the map here yet.")}</Typography>
                            <Button size="small" sx={{ color: COLOR }} onClick={() => navigate(`/restaurants${q ? `?q=${encodeURIComponent(q)}` : ""}`)}>
                                {t("restaurantApp.map.seeList", "See the list of restaurants")}
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.75 }}>
                {t("restaurantApp.map.privacy", "Your own position stays in your browser. Restaurants appear where they pinned their address.")}
            </Typography>
            {markers.length > 0 && (
                <Stack spacing={1.25} sx={{ mt: 2.5 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>{me ? t("restaurantApp.map.nearest", "Nearest first") : t("restaurantApp.map.inCity", "In this city")}</Typography>
                    {markers.slice(0, 40).map((item) => (
                        <Paper key={item.key} variant="outlined" sx={{ p: 1.5, borderRadius: "14px", cursor: "pointer" }} onClick={() => navigate(`/restaurants/${item.restaurant.id}`)}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <RestaurantLogo restaurant={item.restaurant} size={44} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                        <Typography sx={{ fontWeight: 800 }} noWrap>{item.restaurant.name}</Typography>
                                        <RatingLine rating={item.restaurant.rating} />
                                    </Stack>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">
                                        {[(item.restaurant.cuisines || []).slice(0, 2).map((value) => cuisineLabel(t, value)).join(", "), [item.restaurant.address, cityName(item.restaurant.city, lang)].filter(Boolean).join(", "), item.distanceKm != null ? t("restaurantApp.map.km", "{{km}} km", { km: item.distanceKm }) : ""].filter(Boolean).join(" · ")}
                                    </Typography>
                                </Box>
                                <OpenNowChip open={item.restaurant.openNow} />
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            )}
        </Box>
    );
}
