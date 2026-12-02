// src/Apps/DailyWorker/Saved/savedWorkersStore.js
// The worker profiles I saved, shared by every page of this tab (list cards,
// profile page, "Saved profiles"): loaded once, updated when I save / remove.

import { useEffect, useSyncExternalStore } from "react";

import axiosInstance from "../../../api/axiosInstance";

let ids = new Set();
let loading = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function loadSavedWorkerIds({ force = false } = {}) {
    if (loading && !force) return loading;
    loading = axiosInstance
        .get("/workers/saved/ids")
        .then(({ data }) => {
            ids = new Set(data.ids || []);
            emit();
        })
        .catch(() => {
            loading = null; // not logged in or offline: try again next time
        });
    return loading;
}

/** Save (true) or remove (false) a profile; the change shows everywhere at once. */
export async function setWorkerSaved(workerId, saved) {
    const before = ids;
    ids = new Set(ids);
    if (saved) ids.add(String(workerId));
    else ids.delete(String(workerId));
    emit();
    try {
        if (saved) await axiosInstance.put(`/workers/saved/${workerId}`);
        else await axiosInstance.delete(`/workers/saved/${workerId}`);
    } catch (error) {
        ids = before;
        emit();
        throw error;
    }
}

/** Is this profile saved? (true / false; loads the list the first time). */
export function useIsWorkerSaved(workerId) {
    useEffect(() => {
        loadSavedWorkerIds();
    }, []);
    return useSyncExternalStore(subscribe, () => ids.has(String(workerId)));
}
