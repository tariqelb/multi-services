// src/Apps/Driver/Components/RequestsMap.jsx
// Taxi driver: the open requests on a map. A green pin per pickup (with a
// number, the same order as the list); a tap shows the route and the client's
// price status, "Open" opens the request. Requests without an exact pickup are
// put on their city centre (dashed pin). The driver's own place in blue.

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Typography } from "@mui/material";

import { cityCenter } from "../../../data/moroccoCityCenters";
import { langOf, placeText } from "../driverFormat";
import { MAPTILER_API_KEY, MOROCCO, STYLE_URL, dotElement, hasPoint, maplibregl } from "./taxiMapBase";

function numberPin(number, approximate) {
    const element = document.createElement("button");
    element.type = "button";
    element.style.cssText = `width:32px;height:32px;border-radius:50%;background:#16A34A;color:#fff;font-weight:800;font-size:14px;border:3px ${approximate ? "dashed" : "solid"} #fff;box-shadow:0 2px 8px rgba(15,23,42,.4);cursor:pointer;display:grid;place-items:center;padding:0;`;
    element.textContent = String(number);
    return element;
}

export default function RequestsMap({ requests = [], me = null, onOpen, height = 380 }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const isRtl = i18n.dir?.() === "rtl";
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const openRef = useRef(onOpen);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        openRef.current = onOpen;
    }, [onOpen]);

    const points = useMemo(
        () =>
            requests
                .map((request, index) => {
                    const exact = hasPoint(request.pickup);
                    const point = exact ? { lat: Number(request.pickup.lat), lng: Number(request.pickup.lng) } : cityCenter(request.pickup?.city);
                    return point ? { request, number: index + 1, point, approximate: !exact } : null;
                })
                .filter(Boolean),
        [requests]
    );

    useEffect(() => {
        if (!MAPTILER_API_KEY || !containerRef.current) return undefined;
        const start = points[0]?.point || (hasPoint(me) ? me : MOROCCO);
        let map;
        try {
            map = new maplibregl.Map({ container: containerRef.current, style: STYLE_URL, center: [start.lng, start.lat], zoom: points.length ? 13 : 6, cooperativeGestures: true });
        } catch (error) {
            console.error("Requests map:", error);
            queueMicrotask(() => setFailed(true));
            return undefined;
        }
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), isRtl ? "top-left" : "top-right");
        return () => {
            map.remove();
            mapRef.current = null;
        };
    }, [isRtl]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return undefined;
        const markers = [];
        const bounds = new maplibregl.LngLatBounds();
        // Me first: the clients' pins stay on top.
        if (hasPoint(me)) {
            markers.push(new maplibregl.Marker({ element: dotElement("#2563EB", t("driverApp.requests.you", "You"), 18) }).setLngLat([me.lng, me.lat]).addTo(map));
            bounds.extend([me.lng, me.lat]);
        }
        // Pickups at the same place are spread around it (pixels), so each one can be tapped.
        const seen = new Map();

        points.forEach(({ request, number, point, approximate }) => {
            const key = `${point.lat.toFixed(4)},${point.lng.toFixed(4)}`;
            const index = seen.get(key) || 0;
            seen.set(key, index + 1);
            const offset = index ? [Math.round(34 * Math.cos(index * 1.2)), Math.round(34 * Math.sin(index * 1.2))] : [0, 0];
            const content = document.createElement("div");
            content.style.cssText = "font-family:inherit;min-width:180px;max-width:240px;";
            const from = document.createElement("div");
            from.style.cssText = "font-weight:700;color:#166534;";
            from.textContent = `● ${placeText(request.pickup, lang)}`;
            const to = document.createElement("div");
            to.style.cssText = "font-weight:700;color:#991B1B;margin-top:2px;";
            to.textContent = `● ${placeText(request.destination, lang)}`;
            const info = document.createElement("div");
            info.style.cssText = "font-size:12px;color:#475569;margin-top:4px;";
            info.textContent = [
                request.distanceFromMe != null ? t("driverApp.ride.fromYou", "{{km}} km from you", { km: request.distanceFromMe }) : "",
                approximate ? t("driverApp.requests.approxPickup", "Exact pickup not given") : "",
            ]
                .filter(Boolean)
                .join(" · ");
            const button = document.createElement("button");
            button.type = "button";
            button.style.cssText = "margin-top:8px;width:100%;border:0;border-radius:8px;background:#2563EB;color:#fff;font-weight:700;padding:7px;cursor:pointer;";
            button.textContent = request.myOffer ? t("driverApp.requests.openRequest", "Open") : t("driverApp.requests.sendPrice", "Send a price");
            button.addEventListener("click", () => openRef.current?.(request));
            content.append(from, to, info, button);

            const popup = new maplibregl.Popup({ offset: [offset[0], offset[1] - 18], closeButton: true, maxWidth: "260px" }).setDOMContent(content);
            const marker = new maplibregl.Marker({ element: numberPin(number, approximate), offset }).setLngLat([point.lng, point.lat]).setPopup(popup).addTo(map);
            markers.push(marker);
            bounds.extend([point.lng, point.lat]);
        });

        if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 0 });

        return () => markers.forEach((marker) => marker.remove());
    }, [points, me?.lat, me?.lng, lang, t]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!MAPTILER_API_KEY || failed) return <Alert severity="info">{t("searchMap.missingKey", "The map is not configured (VITE_MAPTILER_API_KEY).")}</Alert>;

    return (
        <Box>
            <Box sx={{ position: "relative", height, borderRadius: "14px", overflow: "hidden", border: "1px solid", borderColor: "divider", bgcolor: "neutral.200" }}>
                <Box ref={containerRef} dir="ltr" sx={{ position: "absolute", inset: 0 }} />
            </Box>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
                {t("driverApp.requests.mapHint", "Green numbers: where the clients wait (same order as the list). Dashed: only the city is known. Blue: you.")}
            </Typography>
        </Box>
    );
}
