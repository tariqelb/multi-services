// src/Apps/Companies/useCompanyLive.js
// Live updates of the Services & Companies pages: the server sends
// "company:update" ({ type, requestId | appointmentId, ... }) to the people
// concerned. `onUpdate` runs for each one (filtered by `match`); `pollMs`
// refreshes anyway (closed socket, phone asleep).

import { useEffect, useRef } from "react";

import { socket } from "../../Socket/Socket";

export default function useCompanyLive(onUpdate, { match, pollMs = 0, enabled = true } = {}) {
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
        socket.on("company:update", handle);
        const timer = pollMs ? setInterval(() => callback.current?.({ type: "poll" }), pollMs) : null;
        return () => {
            socket.off("company:update", handle);
            if (timer) clearInterval(timer);
        };
    }, [enabled, pollMs]);
}
