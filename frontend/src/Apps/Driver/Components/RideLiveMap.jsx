// src/Apps/Driver/Components/RideLiveMap.jsx
//
// Live map of a ride for the client (MapLibre + MapTiler): pickup (green),
// destination (red) and the taxi (yellow), which moves as the driver shares
// his position. Framed on the taxi and the next place (pickup, then destination).

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Alert, Box, Chip, Stack, Typography } from "@mui/material";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";

maplibregl.setWorkerUrl(workerUrl);

const MAPTILER_API_KEY = import.meta.env.VITE_MAPTILER_API_KEY;
const MAPTILER_MAP_ID = import.meta.env.VITE_MAPTILER_MAP_ID || "streets-v4";
const STYLE_URL = `https://api.maptiler.com/maps/${MAPTILER_MAP_ID}/style.json?key=${MAPTILER_API_KEY}`;

const hasPoint = (place) => place?.lat != null && place?.lng != null;

function dot(color, label) {
    const element = document.createElement("div");
    element.style.cssText = `width:22px;height:22px;border-radius:50%;background:${color};border:3px solid var(--ms-FFFFFF);box-shadow:0 2px 6px rgba(15,23,42,.35);`;
    element.setAttribute("aria-label", label);
    return element;
}

function taxi(label) {
    const element = document.createElement("div");
    element.style.cssText =
        "width:38px;height:38px;border-radius:50%;background:#FACC15;border:3px solid #111827;display:grid;place-items:center;font-size:20px;box-shadow:0 4px 10px rgba(15,23,42,.35);transition:transform .3s;";
    element.textContent = "🚕";
    element.setAttribute("aria-label", label);
    return element;
}

export default function RideLiveMap({ request, live }) {
    const { t, i18n } = useTranslation();
    const isRtl = i18n.dir?.() === "rtl";
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const taxiRef = useRef(null);
    const [ready, setReady] = useState(false);
    const [mapError, setMapError] = useState(MAPTILER_API_KEY ? "" : "missingKey");

    const pickup = hasPoint(request.pickup) ? request.pickup : null;
    const destination = hasPoint(request.destination) ? request.destination : null;
    const started = request.rideStatus === "started";

    /* map + fixed places */
    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current) return undefined;
        let map;
        try {
            const center = live || pickup || destination || { lat: 31.79, lng: -7.09 };
            map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: [center.lng, center.lat], zoom: live || pickup ? 13 : 5, cooperativeGestures: true });
        } catch (error) {
            console.error("Ride map:", error);
            queueMicrotask(() => setMapError("failed"));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        map.on("load", () => setReady(true));
        map.on("error", (event) => console.error("Ride map resource:", event?.error));
        if (pickup) new maplibregl.Marker({ element: dot("#16A34A", t("driverApp.ride.from", "Pickup")) }).setLngLat([pickup.lng, pickup.lat]).addTo(map);
        if (destination) new maplibregl.Marker({ element: dot("#DC2626", t("driverApp.ride.to", "Destination")) }).setLngLat([destination.lng, destination.lat]).addTo(map);
        return () => {
            map.remove();
            mapRef.current = null;
            taxiRef.current = null;
            setReady(false);
        };
        // The map is built once per ride (positions move through the effect below).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [request.id, isRtl]);

    /* the taxi */
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !ready) return;
        if (!live) {
            taxiRef.current?.remove();
            taxiRef.current = null;
            return;
        }
        if (!taxiRef.current) taxiRef.current = new maplibregl.Marker({ element: taxi(t("driverApp.live.taxi", "Your taxi")) }).setLngLat([live.lng, live.lat]).addTo(map);
        else taxiRef.current.setLngLat([live.lng, live.lat]);

        // Frame the taxi and the next place.
        const next = started ? destination : pickup;
        if (next) {
            const bounds = new maplibregl.LngLatBounds([live.lng, live.lat], [live.lng, live.lat]).extend([next.lng, next.lat]);
            map.fitBounds(bounds, { padding: 70, maxZoom: 16, duration: 700 });
        } else {
            map.easeTo({ center: [live.lng, live.lat], duration: 700 });
        }
    }, [live, ready, started, pickup, destination, t]);

    if (mapError) {
        return (
            <Alert severity="info" sx={{ borderRadius: "14px" }}>
                {mapError === "missingKey" ? t("searchMap.missingKey", "The map is not configured (VITE_MAPTILER_API_KEY).") : t("searchMap.error", "The map could not be loaded.")}
            </Alert>
        );
    }

    return (
        <Box>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", mb: 1, flexWrap: "wrap" }}>
                <LocalTaxiRoundedIcon sx={{ color: "#CA8A04" }} />
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{t("driverApp.live.title", "Follow your taxi")}</Typography>
                {live ? (
                    <Chip
                        color="success"
                        size="small"
                        label={
                            live.distanceKm != null
                                ? started
                                    ? t("driverApp.live.toDestination", "{{km}} km to the destination · ≈ {{min}} min", { km: live.distanceKm, min: live.etaMinutes })
                                    : t("driverApp.live.toPickup", "{{km}} km from you · ≈ {{min}} min", { km: live.distanceKm, min: live.etaMinutes })
                                : t("driverApp.live.on", "Live position")
                        }
                    />
                ) : (
                    <Chip size="small" variant="outlined" label={t("driverApp.live.waiting", "Waiting for the driver's position…")} />
                )}
            </Stack>
            <Box sx={{ position: "relative", height: { xs: 280, md: 340 }, borderRadius: "14px", overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "neutral.200" }}>
                <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
            </Box>
        </Box>
    );
}
