// src/Apps/Companies/List/CompaniesMapPage.jsx
//
// /services-companies/map — companies and their branches on the map. With
// your permission the page uses your position (only in your browser, never
// saved) to centre the map and sort by distance; or choose a city. Search by
// name or service. A tap: name, category, address, open now, "See the page".
// API: GET /api/company/companies/map?lat&lng&radius&city&q&category&verified&openNow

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
import CompanyLogo from "../Components/CompanyLogo";
import VerifiedBadge from "../Components/VerifiedBadge";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import { CATEGORIES, COLOR, categoryLabel, cityName, langOf } from "../companyFormat";

const RADII = [5, 10, 20, 40];

function markerElement(label, verified) {
    const element = document.createElement("div");
    element.style.cssText = `width:34px;height:34px;border-radius:10px;background:${COLOR};border:3px solid ${verified ? "#2563EB" : "#fff"};display:grid;place-items:center;color:#fff;font-weight:900;font-size:13px;box-shadow:0 4px 10px rgba(15,23,42,.35);cursor:pointer;`;
    element.textContent = String(label || "?").trim().charAt(0).toUpperCase();
    element.setAttribute("aria-label", label);
    element.title = label;
    return element;
}

function popupContent(marker, { t, lang, onPage }) {
    const { company } = marker;
    const box = document.createElement("div");
    box.style.cssText = "min-width:200px;max-width:250px;font-family:inherit;";
    const name = document.createElement("div");
    name.style.cssText = "font-weight:800;font-size:15px;";
    name.textContent = `${company.name}${company.verified ? " ✓" : ""}`;
    const meta = document.createElement("div");
    meta.style.cssText = `font-size:12px;color:${COLOR};font-weight:700;margin-top:2px;`;
    meta.textContent = categoryLabel(t, company.category);
    const place = document.createElement("div");
    place.style.cssText = "font-size:12px;color:#475569;margin-top:4px;";
    place.textContent = [marker.name, marker.address, cityName(marker.city, lang)].filter(Boolean).join(", ");
    const extra = document.createElement("div");
    extra.style.cssText = "font-size:12px;font-weight:700;margin-top:4px;";
    extra.style.color = marker.openNow ? "#15803D" : "#64748B";
    extra.textContent = [marker.openNow === true ? t("business.hours.openNow", "Open now") : marker.openNow === false ? t("business.hours.closedNow", "Closed now") : "", marker.distanceKm != null ? t("companyApp.map.km", "{{km}} km", { km: marker.distanceKm }) : ""].filter(Boolean).join(" · ");
    const page = document.createElement("button");
    page.type = "button";
    page.style.cssText = `margin-top:8px;width:100%;border:0;border-radius:8px;background:${COLOR};color:#fff;font-weight:800;padding:8px;cursor:pointer;`;
    page.textContent = t("companyApp.map.page", "See the page");
    page.addEventListener("click", onPage);
    const services = document.createElement("div");
    services.style.cssText = "font-size:12px;color:#1E293B;margin-top:4px;";
    services.textContent = (company.serviceTitles || []).join(" · ");
    box.append(name, meta, place, services, extra, page);
    return box;
}

export default function CompaniesMapPage() {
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
    const [radius, setRadius] = useState(10);
    const [category, setCategory] = useState(search.get("category") || "");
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
        return { ...(me ? { lat: me.lat, lng: me.lng, radius } : { city }), ...(category ? { category } : {}), ...(openNow ? { openNow: "true" } : {}), ...(q ? { q } : {}) };
    }, [me, city, radius, category, openNow, q]);

    useEffect(() => {
        if (!params) return undefined;
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                const { data } = await axiosInstance.get("/company/companies/map", { params });
                if (!cancelled) {
                    setMarkers(data.markers || []);
                    setError("");
                }
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("companyApp.map.loadFailed", "Unable to load the map."));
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
            console.error("Companies map:", initError);
            queueMicrotask(() => setMapError("failed"));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        map.on("load", () => {
            map.addSource("company-radius", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
            map.addLayer({ id: "company-radius-fill", type: "fill", source: "company-radius", paint: { "fill-color": COLOR, "fill-opacity": 0.05 } });
            map.addLayer({ id: "company-radius-line", type: "line", source: "company-radius", paint: { "line-color": COLOR, "line-width": 1.5, "line-dasharray": [2, 2] } });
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
        const source = map.getSource("company-radius");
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
        if (me) markersRef.current.push(new maplibregl.Marker({ element: dotElement("#2563EB", t("companyApp.map.you", "You"), 18) }).setLngLat([me.lng, me.lat]).addTo(map));
        markers.forEach((item) => {
            const popup = new maplibregl.Popup({ offset: 22, maxWidth: "270px" }).setDOMContent(
                popupContent(item, { t, lang, onPage: () => navigate(`/services-companies/${item.company.id}`) })
            );
            markersRef.current.push(new maplibregl.Marker({ element: markerElement(item.company.name, item.company.verified) }).setLngLat([item.lng, item.lat]).setPopup(popup).addTo(map));
        });
        return undefined;
    }, [ready, markers, me, t, lang, navigate]);

    const cityOption = moroccanCities.find((item) => item.en === city) || null;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <PageHeader
                icon={<TravelExploreRoundedIcon />}
                title={t("companyApp.map.title", "Companies on the map")}
                subtitle={t("companyApp.map.subtitle", "Their offices, shops and branches near you. Search by name or service, then tap one to see its page and contact it.")}
                action={<Chip color="secondary" variant="outlined" sx={{ fontWeight: 700 }} label={t("companyApp.map.count", "{{count}} places", { count: markers.length })} />}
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
                        sx={{ minWidth: 200, flex: { md: 1 }, maxWidth: { md: 260 } }}
                        options={moroccanCities}
                        value={cityOption}
                        onChange={(_, option) => {
                            setCity(option?.en || "");
                            if (option) setMe(null);
                        }}
                        getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                        isOptionEqualToValue={(option, other) => option.en === other.en}
                        renderInput={(props) => <TextField {...props} label={t("companyApp.map.orCity", "Or choose a city")} />}
                    />
                    <TextField
                        size="small"
                        value={qInput}
                        onChange={(event) => setQInput(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") setQ(qInput.trim());
                        }}
                        onBlur={() => setQ(qInput.trim())}
                        label={t("companyApp.map.search", "Name or service")}
                        placeholder={t("companyApp.map.searchHint", "e.g. website, cleaning")}
                        sx={{ minWidth: 200, flex: { md: 1 }, maxWidth: { md: 260 } }}
                        slotProps={{
                            htmlInput: { maxLength: 80 },
                            input: {
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton size="small" edge="end" aria-label={t("companyApp.list.search", "Search")} onClick={() => setQ(qInput.trim())}>
                                            <SearchRoundedIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                    <TextField select size="small" label={t("companyApp.list.category", "Category")} value={category} onChange={(event) => setCategory(event.target.value)} sx={{ minWidth: 200 }}>
                        <MenuItem value="">{t("companyApp.list.any", "Any")}</MenuItem>
                        {CATEGORIES.map((item) => (
                            <MenuItem key={item.value} value={item.value}>{categoryLabel(t, item.value)}</MenuItem>
                        ))}
                    </TextField>
                    <Chip clickable label={t("business.hours.openNow", "Open now")} color={openNow ? "secondary" : "default"} variant={openNow ? "filled" : "outlined"} onClick={() => setOpenNow(!openNow)} />
                    {loading && <CircularProgress size={18} />}
                </Stack>
                {locateFailed && !city && <Alert severity="info" sx={{ mt: 1.5 }}>{t("companyApp.map.locateFailed", "Your position is not available: allow the location in your browser, or choose a city.")}</Alert>}
            </Paper>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {mapError ? (
                <Alert severity="info">{t("searchMap.missingKey", "The map is not configured (VITE_MAPTILER_API_KEY).")}</Alert>
            ) : (
                <Box sx={{ position: "relative", height: { xs: "60vh", md: 520 }, minHeight: 360, borderRadius: "16px", overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "neutral.200" }}>
                    <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
                    {ready && params && !loading && !markers.length && (
                        <Box sx={{ position: "absolute", left: "50%", top: 14, transform: "translateX(-50%)", bgcolor: "background.paper", borderRadius: 2, boxShadow: 3, px: 2, py: 1, maxWidth: "88%", textAlign: "center", zIndex: 2 }}>
                            <Typography sx={{ fontWeight: 700 }}>{t("companyApp.map.none", "No company with an address on the map here yet.")}</Typography>
                            <Button size="small" color="secondary" onClick={() => navigate(`/services-companies${q ? `?q=${encodeURIComponent(q)}` : ""}`)}>
                                {t("companyApp.map.seeList", "See the list of companies")}
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.75 }}>
                {t("companyApp.map.privacy", "Your own position stays in your browser. Companies appear at the address they published.")}
            </Typography>
            {markers.length > 0 && (
                <Stack spacing={1.25} sx={{ mt: 2.5 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>{me ? t("companyApp.map.nearest", "Nearest first") : t("companyApp.map.inCity", "In this city")}</Typography>
                    {markers.slice(0, 40).map((item) => (
                        <Paper key={item.key} variant="outlined" sx={{ p: 1.5, borderRadius: "14px", cursor: "pointer" }} onClick={() => navigate(`/services-companies/${item.company.id}`)}>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                <CompanyLogo company={item.company} size={44} />
                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                        <Typography sx={{ fontWeight: 800 }} noWrap>{item.company.name}</Typography>
                                        {item.company.verified && <VerifiedBadge iconOnly />}
                                    </Stack>
                                    {item.company.serviceTitles?.length > 0 && <Typography variant="caption" sx={{ display: "block" }} noWrap>{item.company.serviceTitles.join(" · ")}</Typography>}
                                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">
                                        {[categoryLabel(t, item.company.category), [item.address, cityName(item.city, lang)].filter(Boolean).join(", "), item.distanceKm != null ? t("companyApp.map.km", "{{km}} km", { km: item.distanceKm }) : ""].filter(Boolean).join(" · ")}
                                    </Typography>
                                </Box>
                                <OpenNowChip open={item.openNow} />
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            )}
        </Box>
    );
}
