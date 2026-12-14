// src/native/PullToRefresh.jsx
// Android app only: pull the page down from the top to reload it (like most
// apps). Not started on maps, inside open windows, or inside a list that is
// not scrolled to its top.

import { useEffect, useRef, useState } from "react";
import { Box, CircularProgress } from "@mui/material";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";

import { isNativeApp } from "./platform";
import { canStartPull, PULL_THRESHOLD } from "./pullRules";

export default function PullToRefresh() {
    const [pull, setPull] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const start = useRef(null);
    const distance = useRef(0);

    useEffect(() => {
        if (!isNativeApp()) return undefined;
        const onStart = (event) => {
            start.current = event.touches.length === 1 && canStartPull(event.target) ? event.touches[0].clientY : null;
            distance.current = 0;
        };
        const onMove = (event) => {
            if (start.current === null) return;
            const delta = event.touches[0].clientY - start.current;
            if (delta <= 0 || window.scrollY > 0) {
                distance.current = 0;
                setPull(0);
                return;
            }
            distance.current = Math.min(delta * 0.5, PULL_THRESHOLD * 1.4);
            setPull(distance.current);
        };
        const onEnd = () => {
            if (start.current !== null && distance.current >= PULL_THRESHOLD) {
                setRefreshing(true);
                setTimeout(() => window.location.reload(), 150);
            } else {
                setPull(0);
            }
            start.current = null;
            distance.current = 0;
        };
        document.addEventListener("touchstart", onStart, { passive: true });
        document.addEventListener("touchmove", onMove, { passive: true });
        document.addEventListener("touchend", onEnd);
        document.addEventListener("touchcancel", onEnd);
        return () => {
            document.removeEventListener("touchstart", onStart);
            document.removeEventListener("touchmove", onMove);
            document.removeEventListener("touchend", onEnd);
            document.removeEventListener("touchcancel", onEnd);
        };
    }, []);

    if (!isNativeApp() || (!pull && !refreshing)) return null;
    const ready = refreshing || pull >= PULL_THRESHOLD;
    return (
        <Box
            aria-hidden
            sx={{
                position: "fixed",
                top: 72,
                left: "50%",
                zIndex: 2500,
                width: 40,
                height: 40,
                borderRadius: "50%",
                bgcolor: "background.paper",
                boxShadow: 3,
                display: "grid",
                placeItems: "center",
                transform: `translate(-50%, ${refreshing ? PULL_THRESHOLD * 0.6 : pull * 0.6}px)`,
                opacity: refreshing ? 1 : Math.min(1, pull / PULL_THRESHOLD),
            }}
        >
            {refreshing ? (
                <CircularProgress size={20} />
            ) : (
                <ArrowDownwardRoundedIcon color={ready ? "primary" : "action"} sx={{ transition: "transform .15s", transform: ready ? "rotate(180deg)" : "none" }} />
            )}
        </Box>
    );
}
