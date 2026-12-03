// src/Apps/Transporter/Components/useTransportThreads.js
// The client's conversations on a transport request (one per transporter, unread counts).
// API: GET /api/transporter/requests/:id/chat — refreshed on "chat:message" events.

import { useCallback, useEffect, useState } from "react";

import axiosInstance from "../../../api/axiosInstance";
import useTransporterLive from "../useTransporterLive";

/** The client's threads on a request: [{ transporterId, name, unread, count, last }]. */
export default function useTransportThreads(requestId, enabled = true) {
    const [threads, setThreads] = useState([]);
    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/transporter/requests/${requestId}/chat`);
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
    useTransporterLive(() => load(), { match: (payload) => payload.requestId === requestId && payload.type === "chat:message", enabled });
    return { threads, reload: load };
}
