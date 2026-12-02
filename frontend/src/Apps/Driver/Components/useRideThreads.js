// src/Apps/Driver/Components/useRideThreads.js
// The client's conversations on a ride request (one per driver, unread counts).
// API: GET /api/driver/requests/:id/chat — refreshed on "chat:message" events.

import { useCallback, useEffect, useState } from "react";

import axiosInstance from "../../../api/axiosInstance";
import useDriverLive from "../useDriverLive";

/** The client's threads on a request: [{ driverId, name, unread, count, last }]. */
export default function useRideThreads(requestId, enabled = true) {
    const [threads, setThreads] = useState([]);
    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/driver/requests/${requestId}/chat`);
            setThreads(data.threads || []);
        } catch {
            /* the chat is optional */
        }
    }, [requestId]);
    useEffect(() => {
        if (!enabled) return;
        (async () => {
            await load();
        })();
    }, [enabled, load]);
    useDriverLive(() => load(), { match: (payload) => payload.requestId === requestId && payload.type === "chat:message", enabled });
    return { threads, reload: load };
}
