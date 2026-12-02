// src/Components/MapArea/useMapArea.js
// Draws the search area on a MapLibre map and lets the user draw one by hand:
// press, move (mouse or finger) around the place you want, release.
//   const { drawing, startDrawing, cancelDrawing } = useMapArea(mapRef, mapLoaded, area, onAreaChange);

import { useCallback, useEffect, useRef, useState } from "react";

import { areaBounds, areaRing, simplifyStroke } from "./areaGeometry";

const SOURCE = "search-area";
const STROKE = "search-area-stroke";
const COLOR = "#2563EB";

const polygonFeature = (ring) => ({ type: "Feature", geometry: { type: "Polygon", coordinates: [ring] }, properties: {} });
const lineFeature = (points) => ({ type: "Feature", geometry: { type: "LineString", coordinates: points }, properties: {} });
const collection = (features) => ({ type: "FeatureCollection", features });

function ensureLayers(map) {
    if (!map.getSource(SOURCE)) {
        map.addSource(SOURCE, { type: "geojson", data: collection([]) });
        map.addLayer({ id: `${SOURCE}-fill`, type: "fill", source: SOURCE, paint: { "fill-color": COLOR, "fill-opacity": 0.08 } });
        map.addLayer({ id: `${SOURCE}-line`, type: "line", source: SOURCE, paint: { "line-color": COLOR, "line-width": 2.5, "line-dasharray": [2, 1] } });
    }
    if (!map.getSource(STROKE)) {
        map.addSource(STROKE, { type: "geojson", data: collection([]) });
        map.addLayer({ id: `${STROKE}-line`, type: "line", source: STROKE, paint: { "line-color": COLOR, "line-width": 3 } });
    }
}

export default function useMapArea(mapRef, mapLoaded, area, onAreaChange) {
    const [drawing, setDrawing] = useState(false);
    const changeRef = useRef(onAreaChange);
    useEffect(() => {
        changeRef.current = onAreaChange;
    }, [onAreaChange]);

    // Show the area and move the map to it.
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapLoaded) return;
        ensureLayers(map);
        const ring = areaRing(area);
        map.getSource(SOURCE).setData(collection(ring ? [polygonFeature(ring)] : []));
        const bounds = areaBounds(area);
        if (bounds) map.fitBounds(bounds, { padding: 50, maxZoom: 15, duration: 600 });
    }, [mapRef, mapLoaded, area]);

    // Drawing mode: the map stops moving, the line follows the pointer.
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapLoaded || !drawing) return undefined;
        ensureLayers(map);
        const canvas = map.getCanvasContainer();
        const stroke = map.getSource(STROKE);
        let points = null;

        map.dragPan.disable();
        map.dragRotate?.disable();
        map.touchZoomRotate?.disable();
        map.doubleClickZoom.disable();
        canvas.style.cursor = "crosshair";

        const start = (event) => {
            event.preventDefault?.();
            event.originalEvent?.preventDefault?.();
            points = [[event.lngLat.lng, event.lngLat.lat]];
        };
        const move = (event) => {
            if (!points) return;
            event.originalEvent?.preventDefault?.();
            points.push([event.lngLat.lng, event.lngLat.lat]);
            stroke.setData(collection([lineFeature(points)]));
        };
        const end = () => {
            if (!points) return;
            const kept = simplifyStroke(points, (point) => map.project(point));
            points = null;
            stroke.setData(collection([]));
            if (kept.length >= 3) {
                changeRef.current?.({ type: "polygon", points: kept });
                setDrawing(false);
            }
        };

        map.on("mousedown", start);
        map.on("mousemove", move);
        map.on("mouseup", end);
        map.on("touchstart", start);
        map.on("touchmove", move);
        map.on("touchend", end);

        return () => {
            map.off("mousedown", start);
            map.off("mousemove", move);
            map.off("mouseup", end);
            map.off("touchstart", start);
            map.off("touchmove", move);
            map.off("touchend", end);
            stroke.setData(collection([]));
            map.dragPan.enable();
            map.dragRotate?.enable();
            map.touchZoomRotate?.enable();
            map.doubleClickZoom.enable();
            canvas.style.cursor = "";
        };
    }, [mapRef, mapLoaded, drawing]);

    const startDrawing = useCallback(() => setDrawing(true), []);
    const cancelDrawing = useCallback(() => setDrawing(false), []);
    return { drawing, startDrawing, cancelDrawing };
}
