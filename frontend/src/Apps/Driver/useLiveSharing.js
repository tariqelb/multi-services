// src/Apps/Driver/useLiveSharing.js
// The chosen driver shares his position with his client during the ride:
// the browser follows the position (watchPosition) and sends it at most every
// 10 seconds (or at once after a move of 50 m), while `active`.
// -> { status: "off" | "waiting" | "sharing" | "denied" | "unavailable", lastSent }

import { useEffect, useRef, useState } from "react";

import axiosInstance from "../../api/axiosInstance";

const MIN_INTERVAL = 10000;

const meters = (a, b) => {
    const rad = (value) => (value * Math.PI) / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

export default function useLiveSharing(requestId, active) {
    const [state, setState] = useState({ status: "off", lastSent: null });
    const last = useRef({ at: 0, point: null });

    useEffect(() => {
        if (!active || !requestId) return undefined;
        if (!navigator.geolocation) {
            queueMicrotask(() => setState({ status: "unavailable", lastSent: null }));
            return undefined;
        }
        let stopped = false;
        queueMicrotask(() => !stopped && setState((current) => ({ ...current, status: current.status === "sharing" ? "sharing" : "waiting" })));

        const send = async (position) => {
            const point = { lat: position.coords.latitude, lng: position.coords.longitude };
            const now = Date.now();
            const moved = last.current.point ? meters(last.current.point, point) : Infinity;
            if (now - last.current.at < MIN_INTERVAL && moved < 50) return;
            last.current = { at: now, point };
            try {
                await axiosInstance.patch(`/driver/requests/${requestId}/location`, { ...point, heading: position.coords.heading });
                if (!stopped) setState({ status: "sharing", lastSent: new Date() });
            } catch (error) {
                // The ride ended meanwhile: stop quietly.
                if (!stopped && error.response?.data?.code === "NOT_LIVE") setState({ status: "off", lastSent: null });
            }
        };

        const watch = navigator.geolocation.watchPosition(
            send,
            (error) => !stopped && setState({ status: error.code === 1 ? "denied" : "unavailable", lastSent: null }),
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
        );
        return () => {
            stopped = true;
            navigator.geolocation.clearWatch(watch);
        };
    }, [requestId, active]);

    return active ? state : { status: "off", lastSent: null };
}
