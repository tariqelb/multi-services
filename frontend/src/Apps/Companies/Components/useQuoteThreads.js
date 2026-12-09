// src/Apps/Companies/Components/useQuoteThreads.js
// The client's conversations on a quote request (one per company, unread counts).
// API: GET /api/company/quotes/:id/chat — refreshed on "chat:message" events.

import { useCallback, useEffect, useState } from "react";

import axiosInstance from "../../../api/axiosInstance";
import useCompanyLive from "../useCompanyLive";

/** The client's threads on a request: [{ companyId, name, unread, count, last }]. */
export default function useQuoteThreads(requestId, enabled = true) {
    const [threads, setThreads] = useState([]);
    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/company/quotes/${requestId}/chat`);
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
    useCompanyLive(() => load(), { match: (payload) => payload.requestId === requestId && payload.type === "chat:message", enabled });
    return { threads, reload: load };
}
