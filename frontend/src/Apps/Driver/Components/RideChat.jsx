// src/Apps/Driver/Components/RideChat.jsx
//
// Chat about a ride request between the client and one driver: the price,
// the time of a booking, where to wait, the parcel...
//   <RideChat requestId driverId? />   inline (driver side, or a thread of the client)
//   <RideChatDialog open driverId name onClose />   the client opens a driver's thread
// API: GET/POST /api/driver/requests/:id/chat  — live with "chat:message" events.

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, CircularProgress } from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

import axiosInstance from "../../../api/axiosInstance";
import useDriverLive from "../useDriverLive";
import { formatDateTime, langOf } from "../driverFormat";

export default function RideChat({ requestId, driverId = "", height = 320, onRead }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [state, setState] = useState({ loading: true, messages: [], canWrite: false, reason: "" });
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const listRef = useRef(null);

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/driver/requests/${requestId}/chat`, { params: driverId ? { driverId } : {} });
            setState({ loading: false, messages: data.messages || [], canWrite: Boolean(data.canWrite), reason: data.reason || "" });
            onRead?.();
        } catch (requestError) {
            setState({ loading: false, messages: [], canWrite: false, reason: requestError.response?.data?.message || "" });
        }
    }, [requestId, driverId, onRead]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useDriverLive(() => load(), {
        match: (payload) => payload.requestId === requestId && payload.type === "chat:message" && (!driverId || payload.driverId === driverId),
        pollMs: 30000,
    });

    useEffect(() => {
        const list = listRef.current;
        if (list) list.scrollTop = list.scrollHeight;
    }, [state.messages.length]);

    const send = async () => {
        const value = text.trim();
        if (!value) return;
        try {
            setSending(true);
            setError("");
            const { data } = await axiosInstance.post(`/driver/requests/${requestId}/chat`, { text: value, ...(driverId ? { driverId } : {}) });
            setText("");
            setState((current) => ({ ...current, messages: [...current.messages, data.message] }));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.chat.failed", "Unable to send your message."));
        } finally {
            setSending(false);
        }
    };

    return (
        <Stack spacing={1.25}>
            <Box ref={listRef} sx={{ height, overflowY: "auto", bgcolor: "neutral.50", borderRadius: 2, p: 1.25, border: "1px solid", borderColor: "divider" }}>
                {state.loading ? (
                    <Box sx={{ display: "grid", placeItems: "center", height: "100%" }}>
                        <CircularProgress size={24} />
                    </Box>
                ) : !state.messages.length ? (
                    <Typography variant="body2" sx={{ color: "text.secondary", textAlign: "center", mt: 4, px: 2 }}>
                        {t("driverApp.chat.empty", "No message yet. Ask about the price, the time or where to meet.")}
                    </Typography>
                ) : (
                    <Stack spacing={0.75}>
                        {state.messages.map((message) => (
                            <Box key={message.id} sx={{ display: "flex", justifyContent: message.mine ? "flex-end" : "flex-start" }}>
                                <Box
                                    sx={{
                                        maxWidth: "80%",
                                        px: 1.5,
                                        py: 0.75,
                                        borderRadius: 2.5,
                                        bgcolor: message.mine ? "#2563EB" : "background.paper",
                                        color: message.mine ? "#fff" : "text.primary",
                                        border: message.mine ? "none" : "1px solid var(--ms-E2E8F0)",
                                    }}
                                >
                                    <Typography variant="body2" dir="auto" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.text}</Typography>
                                    <Typography variant="caption" sx={{ opacity: 0.75, display: "block", textAlign: "end", fontSize: "0.68rem" }}>
                                        {formatDateTime(message.createdAt, lang)}
                                    </Typography>
                                </Box>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Box>
            {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}
            {state.canWrite ? (
                <Stack direction="row" spacing={1} sx={{ alignItems: "flex-end" }}>
                    <TextField
                        fullWidth
                        size="small"
                        multiline
                        maxRows={4}
                        placeholder={t("driverApp.chat.placeholder", "Write a message…")}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter" && !event.shiftKey) {
                                event.preventDefault();
                                send();
                            }
                        }}
                        inputProps={{ maxLength: 500 }}
                    />
                    <IconButton color="primary" onClick={send} disabled={sending || !text.trim()} aria-label={t("driverApp.chat.send", "Send")} sx={{ border: "1px solid", borderColor: "divider" }}>
                        <SendRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />
                    </IconButton>
                </Stack>
            ) : (
                !state.loading && state.reason && <Typography variant="caption" sx={{ color: "text.secondary" }}>{state.reason}</Typography>
            )}
        </Stack>
    );
}

export function RideChatDialog({ open, requestId, driverId, name, onClose, onRead }) {
    const { t } = useTranslation();
    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>{t("driverApp.chat.with", "Messages with {{name}}", { name })}</Box>
                <IconButton onClick={onClose} aria-label={t("driverApp.actions.close", "Close")}>
                    <CloseRoundedIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>{open && <RideChat requestId={requestId} driverId={driverId} height={360} onRead={onRead} />}</DialogContent>
        </Dialog>
    );
}
