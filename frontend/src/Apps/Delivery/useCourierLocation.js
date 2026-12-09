// src/Apps/Delivery/useCourierLocation.js
// While a delivery man is available (and shows himself on the map), his
// position is sent every few minutes from the pages he keeps open (My profile,
// Requests for me). Clients only ever see it rounded to ~1 km. Nothing is
// sent when the tab is hidden or the browser refuses the position.

import { useEffect, useState } from "react";

import axiosInstance from "../../api/axiosInstance";
import { currentPosition } from "../../Components/Places/placeUtils";

const EVERY_MS = 3 * 60 * 1000;

export default function useCourierLocation(enabled) {
    const [state, setState] = useState("idle"); // idle | shared | denied
    useEffect(() => {
        if (!enabled) return undefined;
        let stopped = false;
        const send = async () => {
            if (document.visibilityState !== "visible") return;
            const point = await currentPosition({ timeout: 10000 });
            if (stopped) return;
            if (!point) {
                setState("denied");
                return;
            }
            try {
                await axiosInstance.patch("/courier/me/location", point);
                if (!stopped) setState("shared");
            } catch {
                /* next time */
            }
        };
        send();
        const timer = setInterval(send, EVERY_MS);
        return () => {
            stopped = true;
            clearInterval(timer);
        };
    }, [enabled]);
    return enabled ? state : "idle";
}
