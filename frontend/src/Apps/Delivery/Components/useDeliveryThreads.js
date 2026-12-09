// src/Apps/Delivery/Components/useDeliveryThreads.js
// The client's conversations on a delivery request (one per courier, unread counts).
// API: GET /api/delivery-man/requests/:id/chat — refreshed on "chat:message" events.

import { useCallback, useEffect, useState } from "react";

import axiosInstance from "../../../api/axiosInstance";
import useCourierLive from "../useCourierLive";

/** The client's threads on a request: [{ courierId, name, unread, count, last }]. */
export default function useDeliveryThreads(requestId, enabled = true) {
    const [threads, setThreads] = useState([]);
    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/courier/requests/${requestId}/chat`);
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
    useCourierLive(() => load(), { match: (payload) => payload.requestId === requestId && payload.type === "chat:message", enabled });
    return { threads, reload: load };
}
