// src/Apps/Transporter/useTransporterLive.js
// Live updates of the Transporter pages: the server sends "transporter:update"
// ({ type, requestId, ... }) to the people concerned. `onUpdate` runs for each
// one (filtered by `match`); `pollMs` refreshes anyway (closed socket, phone asleep).

import { useEffect, useRef } from "react";

import { socket } from "../../Socket/Socket";

export default function useTransporterLive(onUpdate, { match, pollMs = 0, enabled = true } = {}) {
    const callback = useRef(onUpdate);
    const filter = useRef(match);
    useEffect(() => {
        callback.current = onUpdate;
        filter.current = match;
    });
    useEffect(() => {
        if (!enabled) return undefined;
        const handle = (payload = {}) => {
            if (!filter.current || filter.current(payload)) callback.current?.(payload);
        };
        socket.on("transporter:update", handle);
        const timer = pollMs ? setInterval(() => callback.current?.({ type: "poll" }), pollMs) : null;
        // Lists: catch up at once after a lost connection or when the phone
        // wakes up / the app comes back (events sent meanwhile were missed).
        const catchUp = () => callback.current?.({ type: "poll" });
        const onVisible = () => document.visibilityState === "visible" && catchUp();
        if (pollMs) {
            socket.on("connect", catchUp);
            document.addEventListener("visibilitychange", onVisible);
        }
        return () => {
            socket.off("transporter:update", handle);
            if (timer) clearInterval(timer);
            if (pollMs) {
                socket.off("connect", catchUp);
                document.removeEventListener("visibilitychange", onVisible);
            }
        };
    }, [enabled, pollMs]);
}
