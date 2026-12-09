// src/Apps/Delivery/Components/savedCouriersStore.js
// The couriers I saved, shared by every page (list cards, courier
// page, "Saved couriers"): loaded once, updated when I save / remove.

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

export function loadSavedCourierIds({ force = false } = {}) {
    if (loading && !force) return loading;
    loading = axiosInstance
        .get("/courier/saved/ids")
        .then(({ data }) => {
            ids = new Set(data.ids || []);
            emit();
        })
        .catch(() => {
            loading = null; // not logged in or offline: try again next time
        });
    return loading;
}

/** Save (true) or remove (false) a courier; the change shows everywhere at once. */
export async function setCourierSaved(courierId, saved) {
    const before = ids;
    ids = new Set(ids);
    if (saved) ids.add(String(courierId));
    else ids.delete(String(courierId));
    emit();
    try {
        if (saved) await axiosInstance.put(`/courier/saved/${courierId}`);
        else await axiosInstance.delete(`/courier/saved/${courierId}`);
    } catch (error) {
        ids = before;
        emit();
        throw error;
    }
}

/** Is this courier saved? (true / false; loads the list the first time). */
export function useIsCourierSaved(courierId) {
    useEffect(() => {
        loadSavedCourierIds();
    }, []);
    return useSyncExternalStore(subscribe, () => ids.has(String(courierId)));
}
