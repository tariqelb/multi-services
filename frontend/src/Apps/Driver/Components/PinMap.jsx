// src/Apps/Driver/Components/PinMap.jsx
// A place on a map with a pin you can drag (or tap the map to move it).
// Opens on the point, else on the city, else on Morocco.
//   <PinMap value={{ lat, lng }} city="Agadir" onChange={(point) => ...} color="#16A34A" />

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Typography } from "@mui/material";

import { cityCenter } from "../../../data/moroccoCityCenters";
import { MAPTILER_API_KEY, MOROCCO, STYLE_URL, hasPoint, maplibregl, pinElement } from "./taxiMapBase";

const round6 = (value) => Math.round(value * 1e6) / 1e6;

// Tall enough to find your street and drag the pin comfortably (phone: 360 px).
export default function PinMap({ value, city, onChange, color = "#16A34A", label, hint, height = { xs: 360, sm: 420, md: 480 } }) {
    const { t, i18n } = useTranslation();
    const isRtl = i18n.dir?.() === "rtl";
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);
    const changeRef = useRef(onChange);
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const point = hasPoint(value) ? { lat: Number(value.lat), lng: Number(value.lng) } : null;

    useEffect(() => {
        changeRef.current = onChange;
    }, [onChange]);

    // Map (once)
    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current) return undefined;
        const start = point || cityCenter(city) || MOROCCO;
        let map;
        try {
            map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: [start.lng, start.lat], zoom: point ? 16 : cityCenter(city) ? 13 : 5, cooperativeGestures: true });
        } catch (error) {
            console.error("Pin map:", error);
            queueMicrotask(() => setFailed(true));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        map.on("load", () => setReady(true));
        map.on("click", (event) => changeRef.current?.({ lat: round6(event.lngLat.lat), lng: round6(event.lngLat.lng) }));
        return () => {
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
            setReady(false);
        };
        // Built once; the pin and the city move through the effects below.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isRtl]);

    // The pin follows the value.
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        if (!point) {
            markerRef.current?.remove();
            markerRef.current = null;
            return;
        }
        if (!markerRef.current) {
            markerRef.current = new maplibregl.Marker({ element: pinElement(color, label || t("driverApp.place.pin", "Drag the pin")), draggable: true, anchor: "bottom" })
                .setLngLat([point.lng, point.lat])
                .addTo(map);
            markerRef.current.on("dragend", () => {
                const lngLat = markerRef.current.getLngLat();
                changeRef.current?.({ lat: round6(lngLat.lat), lng: round6(lngLat.lng) });
            });
        } else {
            markerRef.current.setLngLat([point.lng, point.lat]);
        }
        const center = map.getCenter();
        const far = Math.abs(center.lat - point.lat) > 0.01 || Math.abs(center.lng - point.lng) > 0.01;
        if (far) map.easeTo({ center: [point.lng, point.lat], zoom: Math.max(map.getZoom(), 15), duration: 500 });
    }, [point?.lat, point?.lng, color, label, t, ready]); // eslint-disable-line react-hooks/exhaustive-deps

    // A new city without a point: go there.
    useEffect(() => {
        const map = mapRef.current;
        const center = cityCenter(city);
        if (!map || point || !center) return;
        map.easeTo({ center: [center.lng, center.lat], zoom: 13, duration: 500 });
    }, [city]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!MAPTILER_API_KEY || failed) {
        return <Alert severity="info">{t("searchMap.missingKey", "The map is not configured (VITE_MAPTILER_API_KEY).")}</Alert>;
    }

    return (
        <Box>
            <Box sx={{ position: "relative", height, borderRadius: 2, overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "#E2E8F0" }}>
                <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
                {ready && !point && (
                    <Box sx={{ position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", bgcolor: "rgba(17,24,39,.85)", color: "#fff", px: 1.5, py: 0.5, borderRadius: 5, pointerEvents: "none", maxWidth: "85%", textAlign: "center" }}>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                            {hint || t("driverApp.place.tapMap", "Tap the map where you are")}
                        </Typography>
                    </Box>
                )}
            </Box>
            {point && (
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
                    {t("driverApp.place.dragHint", "Drag the pin or tap the map to correct the place.")}
                </Typography>
            )}
        </Box>
    );
}
