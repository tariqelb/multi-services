// src/native/useKeepAwake.js
// Keeps the screen on while `active` (ride or delivery in progress), in the
// Android app and in browsers that support it (Screen Wake Lock API).
// Android drops the lock when the app goes to the background: it is taken
// again when the page comes back.

import { useEffect } from "react";

export default function useKeepAwake(active) {
    useEffect(() => {
        if (!active || typeof navigator === "undefined" || !navigator.wakeLock?.request) return undefined;
        let lock = null;
        let stopped = false;
        const take = async () => {
            if (stopped || document.visibilityState !== "visible" || (lock && !lock.released)) return;
            try {
                lock = await navigator.wakeLock.request("screen");
            } catch {
                /* refused (battery saver...): the screen turns off as usual */
            }
        };
        take();
        document.addEventListener("visibilitychange", take);
        return () => {
            stopped = true;
            document.removeEventListener("visibilitychange", take);
            lock?.release?.().catch(() => {});
        };
    }, [active]);
}
