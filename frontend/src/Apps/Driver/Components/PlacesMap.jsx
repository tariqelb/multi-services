// src/Apps/Driver/Components/PlacesMap.jsx
// Read-only map of a few places (pickup, destination, meeting point...),
// framed on them, with a dashed line between the first two.
//   <PlacesMap places={[{ lat, lng, color: "#16A34A", label: "Pickup" }, ...]} />
// Places without a point are left out; nothing is shown when none has one.

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Stack, Typography } from "@mui/material";

import { MAPTILER_API_KEY, STYLE_URL, dotElement, hasPoint, maplibregl, pinElement } from "./taxiMapBase";

export default function PlacesMap({ places = [], height = 220, line = true, legend = true, interactive = true }) {
    const { i18n } = useTranslation();
    const isRtl = i18n.dir?.() === "rtl";
    const containerRef = useRef(null);
    const [failed, setFailed] = useState(false);
    const shown = useMemo(() => places.filter(hasPoint).map((place) => ({ ...place, lat: Number(place.lat), lng: Number(place.lng) })), [places]);
    const key = shown.map((place) => `${place.lat},${place.lng},${place.color}`).join("|");

    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current || !shown.length) return undefined;
        let map;
        try {
            map = new maplibregl.Map({
                container: containerRef.current,
                style: STYLE_URL,
                center: [shown[0].lng, shown[0].lat],
                zoom: 14,
                cooperativeGestures: true,
                interactive,
                attributionControl: { compact: true },
            });
        } catch (error) {
            console.error("Places map:", error);
            queueMicrotask(() => setFailed(true));
            return undefined;
        }
        if (interactive) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        shown.forEach((place) =>
            new maplibregl.Marker({ element: place.pin ? pinElement(place.color, place.label) : dotElement(place.color, place.label), anchor: place.pin ? "bottom" : "center" })
                .setLngLat([place.lng, place.lat])
                .addTo(map)
        );
        if (shown.length > 1) {
            const bounds = shown.reduce((box, place) => box.extend([place.lng, place.lat]), new maplibregl.LngLatBounds([shown[0].lng, shown[0].lat], [shown[0].lng, shown[0].lat]));
            map.fitBounds(bounds, { padding: 45, maxZoom: 15, duration: 0 });
        }
        if (line && shown.length > 1) {
            map.on("load", () => {
                map.addSource("places-line", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: shown.slice(0, 2).map((place) => [place.lng, place.lat]) } } });
                map.addLayer({ id: "places-line", type: "line", source: "places-line", paint: { "line-color": "#334155", "line-width": 2.5, "line-dasharray": [2, 2] } });
            });
        }
        return () => map.remove();
        // Rebuilt only when the places change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, isRtl, interactive, line]);

    if (!shown.length || !MAPTILER_API_KEY || failed) return null;

    return (
        <Box>
            <Box sx={{ position: "relative", height, borderRadius: 2, overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "#E2E8F0" }}>
                <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
            </Box>
            {legend && shown.some((place) => place.label) && (
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap", mt: 0.75 }}>
                    {shown.map((place) => (
                        <Stack key={`${place.label}-${place.lat}`} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: place.color }} />
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                {place.label}
                            </Typography>
                        </Stack>
                    ))}
                </Stack>
            )}
        </Box>
    );
}
