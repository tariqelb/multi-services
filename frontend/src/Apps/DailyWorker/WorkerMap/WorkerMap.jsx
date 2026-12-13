// src/Apps/DailyWorker/WorkerMap/WorkerMap.jsx
// MapTiler / MapLibre map of daily workers, same behaviour as the vehicle map:
// hover a marker for a card, click it to open the profile.
//   Workshop / shop / garage: round photo, solid blue ring (exact place).
//   Area only: round photo, dashed amber ring and a soft halo (approximate area).

import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { useTranslation } from "react-i18next";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { Alert, Box, CircularProgress, Typography } from "@mui/material";

import getImageUrl from "../../../utils/getImageUrl";
import { defaultFace } from "../workerPictures";
import { fullName } from "../workerFormat";
import WorkerMapCard from "./WorkerMapCard";
import "../../Property/FindByMap/findByMap.css";
import MapAreaToolbar from "../../../Components/MapArea/MapAreaToolbar";
import useMapArea from "../../../Components/MapArea/useMapArea";

maplibregl.setWorkerUrl(workerUrl);

const MAPTILER_API_KEY = import.meta.env.VITE_MAPTILER_API_KEY;
const MAPTILER_MAP_ID = import.meta.env.VITE_MAPTILER_MAP_ID || "streets-v4";
const STYLE_URL = `https://api.maptiler.com/maps/${MAPTILER_MAP_ID}/style.json?key=${MAPTILER_API_KEY}`;
const MOROCCO_CENTER = [-7.0926, 31.7917];

const WORKSHOP_COLOR = "#2563EB";
const AREA_COLOR = "#D97706";
// Material "Engineering" icon, when the worker has no photo and no gender.
const HELMET_PATH =
    "M9 15c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4m13.1-8.16c.01-.11.02-.22.02-.34s-.01-.23-.03-.34l.74-.58c.07-.05.08-.15.04-.22l-.7-1.21c-.04-.08-.14-.1-.21-.08l-.86.35c-.18-.14-.38-.25-.59-.34l-.13-.93c-.02-.08-.09-.15-.18-.15h-1.4c-.09 0-.16.07-.17.15l-.13.93c-.21.09-.41.21-.59.34l-.87-.35c-.08-.03-.17 0-.21.08l-.7 1.21c-.04.08-.03.17.04.22l.74.58c-.02.11-.03.23-.03.34s.01.23.03.34l-.74.58c-.07.05-.08.15-.04.22l.7 1.21c.04.08.14.1.21.08l.87-.35c.18.14.38.25.59.34l.13.93c.01.09.08.15.17.15h1.4c.09 0 .16-.07.17-.15l.13-.93c.21-.09.41-.21.59-.34l.87.35c.08.03.17 0 .21-.08l.7-1.21c.04-.08.03-.17-.04-.22zm-2.6.91c-.69 0-1.25-.56-1.25-1.25s.56-1.25 1.25-1.25 1.25.56 1.25 1.25-.56 1.25-1.25 1.25M4.74 9h8.53c.27 0 .49-.22.49-.49v-.02c0-.27-.22-.49-.49-.49H13c0-1.48-.81-2.75-2-3.45v.95c0 .28-.22.5-.5.5s-.5-.22-.5-.5V4.14C9.68 4.06 9.35 4 9 4s-.68.06-1 .14V5.5c0 .28-.22.5-.5.5S7 5.78 7 5.5v-.95C5.81 5.25 5 6.52 5 8h-.26c-.27 0-.49.22-.49.49v.03c0 .26.22.48.49.48M9 13c1.86 0 3.41-1.28 3.86-3H5.14c.45 1.72 2 3 3.86 3";

function LegendItem({ color, dashed, label }) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, "& + &": { mt: 0.5 } }}>
            <Box sx={{ width: 14, height: 14, borderRadius: "50%", bgcolor: "background.paper", border: `3px ${dashed ? "dashed" : "solid"} ${color}`, boxSizing: "border-box" }} />
            <Typography variant="caption">{label}</Typography>
        </Box>
    );
}

/** Round marker with the worker's photo (or the default man / woman picture). */
function markerElement(worker, label) {
    const isArea = worker.kind === "area";
    const color = isArea ? AREA_COLOR : WORKSHOP_COLOR;
    const element = document.createElement("button");
    element.type = "button";
    element.className = `worker-map-marker ${worker.kind}`;
    element.title = fullName(worker);
    element.setAttribute("aria-label", label);
    Object.assign(element.style, {
        width: "42px",
        height: "42px",
        padding: "0",
        borderRadius: "50%",
        overflow: "hidden",
        backgroundColor: "tint.DBEAFE",
        border: `3px ${isArea ? "dashed" : "solid"} ${color}`,
        // Area: a soft halo says "around here".
        boxShadow: isArea ? `0 0 0 10px ${color}26, 0 2px 6px rgba(0,0,0,0.3)` : "0 2px 6px rgba(0,0,0,0.35)",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        outline: "none",
    });

    const src = getImageUrl(worker.profileImage) || defaultFace(worker.gender);
    if (src) {
        const image = document.createElement("img");
        image.src = src;
        image.alt = "";
        Object.assign(image.style, { width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" });
        element.appendChild(image);
    } else {
        element.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="#1D4ED8" aria-hidden="true"><path d="${HELMET_PATH}"/></svg>`;
    }
    return element;
}

export default function WorkerMap({ workers = [], area = null, onAreaChange, emptyText = "", options, onWorkerClick }) {
    const { t } = useTranslation();
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const markersRef = useRef([]);
    const clickRef = useRef(onWorkerClick);
    const [mapLoaded, setMapLoaded] = useState(false);
    const [mapError, setMapError] = useState("");
    // Open cards: the legend steps aside so it never covers one (small screens).
    const [openCards, setOpenCards] = useState(0);
    const { drawing, startDrawing, cancelDrawing } = useMapArea(mapRef, mapLoaded, area, onAreaChange);

    useEffect(() => {
        clickRef.current = onWorkerClick;
    }, [onWorkerClick]);

    const counts = useMemo(
        () => ({
            workshops: workers.filter((worker) => worker.kind === "workshop").length,
            areas: workers.filter((worker) => worker.kind === "area").length,
        }),
        [workers],
    );

    // Map
    useEffect(() => {
        let cancelled = false;
        let map = null;

        (async () => {
            if (!containerRef.current || !MAPTILER_API_KEY) return;
            try {
                const response = await fetch(STYLE_URL);
                if (!response.ok) throw new Error(`MapTiler returned HTTP ${response.status}: ${response.statusText}`);
                if (cancelled) return;

                map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: MOROCCO_CENTER, zoom: 5.5, attributionControl: true });
                mapRef.current = map;
                map.addControl(new maplibregl.NavigationControl(), "top-right");
                map.addControl(new maplibregl.FullscreenControl(), "top-right");
                map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: false }, trackUserLocation: false }), "top-right");
                map.on("load", () => {
                    if (!cancelled) setMapLoaded(true);
                });
                map.on("error", (event) => console.error("MapLibre resource error:", event.error));
            } catch (error) {
                console.error("Map initialization failed:", error);
                if (!cancelled) setMapError(error.message || t("findMap.map.unknownError", "Unknown error"));
            }
        })();

        return () => {
            cancelled = true;
            map?.remove();
            mapRef.current = null;
        };
    }, [t]);

    // Markers
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapLoaded) return undefined;

        const clear = () => {
            markersRef.current.forEach((item) => {
                clearTimeout(item.closeTimer);
                item.popup.remove();
                // Unmount after the current render.
                setTimeout(() => item.root.unmount(), 0);
                item.marker.remove();
            });
            markersRef.current = [];
        };
        clear();
        if (!workers.length) return clear;

        const bounds = new maplibregl.LngLatBounds();
        // Touch screens: no hover. The browser still sends a "mouseenter" before the
        // click, so hover is ignored there and the first tap shows the card.
        const touch = Boolean(window.matchMedia?.("(hover: none)").matches);

        workers.forEach((worker) => {
            const coordinates = [Number(worker.location.lng), Number(worker.location.lat)];
            bounds.extend(coordinates);

            const element = markerElement(worker, t("workersApp.map.markerLabel", "View {{name}}", { name: fullName(worker) }));

            const popupContainer = document.createElement("div");
            const root = createRoot(popupContainer);
            const popup = new maplibregl.Popup({
                offset: 26,
                closeButton: false,
                closeOnClick: false,
                closeOnMove: false,
                maxWidth: "320px",
                className: "establishment-hover-popup",
            })
                .setLngLat(coordinates)
                .setDOMContent(popupContainer);
            popup.on("open", () => setOpenCards((count) => count + 1));
            popup.on("close", () => setOpenCards((count) => Math.max(0, count - 1)));

            const item = { marker: null, popup, root, closeTimer: null, popupEvents: false };
            const scheduleClose = () => {
                clearTimeout(item.closeTimer);
                item.closeTimer = setTimeout(() => popup.remove(), 180);
            };
            const keepOpen = () => clearTimeout(item.closeTimer);
            const open = () => {
                clearTimeout(item.closeTimer);
                popup.remove();
                clickRef.current?.(worker);
            };

            root.render(<WorkerMapCard worker={worker} options={options} onViewDetails={open} />);

            element.addEventListener("mouseenter", () => {
                if (touch) return;
                keepOpen();
                popup.addTo(map);
                if (!item.popupEvents) {
                    popup.getElement().addEventListener("mouseenter", keepOpen);
                    popup.getElement().addEventListener("mouseleave", scheduleClose);
                    item.popupEvents = true;
                }
            });
            element.addEventListener("mouseleave", () => !touch && scheduleClose());
            element.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                // Touch: first tap shows the card, a second tap (or its button) opens the profile.
                if (touch && !popup.isOpen()) {
                    markersRef.current.forEach((other) => other !== item && other.popup.remove());
                    popup.addTo(map);
                    return;
                }
                open();
            });

            item.marker = new maplibregl.Marker({ element, anchor: "center" }).setLngLat(coordinates).addTo(map);
            markersRef.current.push(item);
        });

        // With a search area the map stays on the area (useMapArea).
        if (!area) {
            if (workers.length === 1) map.flyTo({ center: bounds.getCenter(), zoom: 13, duration: 700 });
            else map.fitBounds(bounds, { padding: 70, maxZoom: 13, duration: 700 });
        }

        return clear;
    }, [mapLoaded, area, workers, options, t]);

    if (!MAPTILER_API_KEY) return <Alert severity="warning">{t("findMap.map.missingApiKey", "The map key is missing.")}</Alert>;

    if (mapError) {
        return (
            <Alert severity="error">
                <Typography sx={{ fontWeight: 700 }}>{t("findMap.map.loadFailed", "The map could not be loaded.")}</Typography>
                <Typography variant="body2">{mapError}</Typography>
            </Alert>
        );
    }

    return (
        <Box className="property-map-wrapper">
            {!mapLoaded && (
                <Box className="find-map-loading" sx={{ position: "absolute", inset: 0, zIndex: 2, bgcolor: "background.paper" }}>
                    <CircularProgress />
                    <Typography sx={{ color: "text.secondary" }}>{t("findMap.map.loading", "Loading the map...")}</Typography>
                </Box>
            )}

            <Box ref={containerRef} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />

            {mapLoaded && onAreaChange && (
                <MapAreaToolbar area={area} onAreaChange={onAreaChange} drawing={drawing} onStartDrawing={startDrawing} onCancelDrawing={cancelDrawing} count={area ? workers.length : undefined} />
            )}
            {mapLoaded && area && !workers.length && !drawing && (
                <Box sx={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", zIndex: 2, bgcolor: "background.paper", borderRadius: 2, boxShadow: 3, px: 2.5, py: 1.5, textAlign: "center", maxWidth: "80%" }}>
                    <Typography sx={{ fontWeight: 700 }}>{emptyText}</Typography>
                </Box>
            )}

            <Box className="property-map-legend" sx={{ transition: "opacity 0.15s", ...(openCards > 0 && { opacity: 0, pointerEvents: "none" }) }}>
                <LegendItem color={WORKSHOP_COLOR} label={t("workersApp.map.legendWorkshops", "Workshop, shop or garage ({{count}})", { count: counts.workshops })} />
                <LegendItem color={AREA_COLOR} dashed label={t("workersApp.map.legendAreas", "Approximate area ({{count}})", { count: counts.areas })} />
            </Box>
        </Box>
    );
}
