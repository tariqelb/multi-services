// When a pull from the top may reload the page (PullToRefresh).

export const PULL_THRESHOLD = 80;

const BLOCKERS = ".MuiModal-root, .MuiPopover-root, .leaflet-container, .maplibregl-map, .mapboxgl-map, canvas, input, textarea, select, [contenteditable='true'], [data-no-pull]";

/** True when a touch on `target` may start a pull-to-refresh. */
export function canStartPull(target, win = window) {
    if (!target || win.scrollY > 0) return false;
    if (target.closest?.(BLOCKERS)) return false;
    // Any open window (dialog, drawer, menu) blocks it.
    if ([...win.document.querySelectorAll(".MuiModal-root")].some((element) => !element.classList.contains("MuiModal-hidden"))) return false;
    // Inside a scrolled list: the list scrolls back first.
    for (let element = target; element && element !== win.document.body; element = element.parentElement) {
        if (element.scrollTop > 0) return false;
    }
    return true;
}
