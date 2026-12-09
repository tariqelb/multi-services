// src/Apps/Restaurants/Components/savedRestaurantsStore.js
// The restaurants I saved, shared by every page (list cards, restaurant
// page, "Saved restaurants"): loaded once, updated when I save / remove.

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

export function loadSavedRestaurantIds({ force = false } = {}) {
    if (loading && !force) return loading;
    loading = axiosInstance
        .get("/restaurant/saved/ids")
        .then(({ data }) => {
            ids = new Set(data.ids || []);
            emit();
        })
        .catch(() => {
            loading = null; // not logged in or offline: try again next time
        });
    return loading;
}

/** Save (true) or remove (false) a restaurant; the change shows everywhere at once. */
export async function setRestaurantSaved(restaurantId, saved) {
    const before = ids;
    ids = new Set(ids);
    if (saved) ids.add(String(restaurantId));
    else ids.delete(String(restaurantId));
    emit();
    try {
        if (saved) await axiosInstance.put(`/restaurant/saved/${restaurantId}`);
        else await axiosInstance.delete(`/restaurant/saved/${restaurantId}`);
    } catch (error) {
        ids = before;
        emit();
        throw error;
    }
}

/** Is this restaurant saved? (true / false; loads the list the first time). */
export function useIsRestaurantSaved(restaurantId) {
    useEffect(() => {
        loadSavedRestaurantIds();
    }, []);
    return useSyncExternalStore(subscribe, () => ids.has(String(restaurantId)));
}
