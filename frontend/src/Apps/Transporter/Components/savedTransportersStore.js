// src/Apps/Transporter/Components/savedTransportersStore.js
// The transporters I saved, shared by every page (list cards, transporter
// page, "Saved transporters"): loaded once, updated when I save / remove.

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

export function loadSavedTransporterIds({ force = false } = {}) {
    if (loading && !force) return loading;
    loading = axiosInstance
        .get("/transporter/saved/ids")
        .then(({ data }) => {
            ids = new Set(data.ids || []);
            emit();
        })
        .catch(() => {
            loading = null; // not logged in or offline: try again next time
        });
    return loading;
}

/** Save (true) or remove (false) a transporter; the change shows everywhere at once. */
export async function setTransporterSaved(transporterId, saved) {
    const before = ids;
    ids = new Set(ids);
    if (saved) ids.add(String(transporterId));
    else ids.delete(String(transporterId));
    emit();
    try {
        if (saved) await axiosInstance.put(`/transporter/saved/${transporterId}`);
        else await axiosInstance.delete(`/transporter/saved/${transporterId}`);
    } catch (error) {
        ids = before;
        emit();
        throw error;
    }
}

/** Is this transporter saved? (true / false; loads the list the first time). */
export function useIsTransporterSaved(transporterId) {
    useEffect(() => {
        loadSavedTransporterIds();
    }, []);
    return useSyncExternalStore(subscribe, () => ids.has(String(transporterId)));
}
