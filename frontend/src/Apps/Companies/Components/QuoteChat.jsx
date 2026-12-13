// src/Apps/Companies/Components/QuoteChat.jsx
//
// Chat about a quote request between the client and one company: the price,
// a visit, the details of the work...
//   <QuoteChat requestId companyId? />   inline (company side, or a thread of the client)
//   <QuoteChatDialog open companyId name onClose />   the client opens a company's thread
// API: GET/POST /api/company/quotes/:id/chat  — live with "chat:message" events.

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, CircularProgress } from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";

import axiosInstance from "../../../api/axiosInstance";
import useCompanyLive from "../useCompanyLive";
import { formatDate, langOf } from "../companyFormat";

export default function QuoteChat({ requestId, companyId = "", height = 320, onRead }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [state, setState] = useState({ loading: true, messages: [], canWrite: false, reason: "" });
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const listRef = useRef(null);

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/company/quotes/${requestId}/chat`, { params: companyId ? { companyId } : {} });
            setState({ loading: false, messages: data.messages || [], canWrite: Boolean(data.canWrite), reason: data.reason || "" });
            onRead?.();
        } catch (requestError) {
            setState({ loading: false, messages: [], canWrite: false, reason: requestError.response?.data?.message || "" });
        }
    }, [requestId, companyId, onRead]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive(() => load(), {
        match: (payload) => payload.requestId === requestId && payload.type === "chat:message" && (!companyId || payload.companyId === companyId),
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
            const { data } = await axiosInstance.post(`/company/quotes/${requestId}/chat`, { text: value, ...(companyId ? { companyId } : {}) });
            setText("");
            setState((current) => ({ ...current, messages: [...current.messages, data.message] }));
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyApp.chat.failed", "Unable to send your message."));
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
                        {t("companyApp.chat.empty", "No message yet. Ask about the price, a visit, the date or the details of the work.")}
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
                                        bgcolor: message.mine ? "#7C3AED" : "background.paper",
                                        color: message.mine ? "#fff" : "text.primary",
                                        border: message.mine ? "none" : "1px solid var(--ms-E2E8F0)",
                                    }}
                                >
                                    <Typography variant="body2" dir="auto" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.text}</Typography>
                                    <Typography variant="caption" sx={{ opacity: 0.75, display: "block", textAlign: "end", fontSize: "0.68rem" }}>
                                        {formatDate(message.createdAt, lang)}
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
                        placeholder={t("companyApp.chat.placeholder", "Write a message…")}
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter" && !event.shiftKey) {
                                event.preventDefault();
                                send();
                            }
                        }}
                        slotProps={{ htmlInput: { maxLength: 1000 } }}
                    />
                    <IconButton color="primary" onClick={send} disabled={sending || !text.trim()} aria-label={t("companyApp.chat.send", "Send")} sx={{ border: "1px solid", borderColor: "divider" }}>
                        <SendRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />
                    </IconButton>
                </Stack>
            ) : (
                !state.loading && state.reason && <Typography variant="caption" sx={{ color: "text.secondary" }}>{state.reason}</Typography>
            )}
        </Stack>
    );
}

export function QuoteChatDialog({ open, requestId, companyId, name, onClose, onRead }) {
    const { t } = useTranslation();
    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>{t("companyApp.chat.with", "Messages with {{name}}", { name })}</Box>
                <IconButton onClick={onClose} aria-label={t("companyApp.actions.close", "Close")}>
                    <CloseRoundedIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>{open && <QuoteChat requestId={requestId} companyId={companyId} height={360} onRead={onRead} />}</DialogContent>
        </Dialog>
    );
}
