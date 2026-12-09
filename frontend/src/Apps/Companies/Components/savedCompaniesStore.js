// src/Apps/Companies/Components/savedCompaniesStore.js
// The companies I saved, shared by every page (list cards, company
// page, "Saved companies"): loaded once, updated when I save / remove.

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

export function loadSavedCompanyIds({ force = false } = {}) {
    if (loading && !force) return loading;
    loading = axiosInstance
        .get("/company/saved/ids")
        .then(({ data }) => {
            ids = new Set(data.ids || []);
            emit();
        })
        .catch(() => {
            loading = null; // not logged in or offline: try again next time
        });
    return loading;
}

/** Save (true) or remove (false) a company; the change shows everywhere at once. */
export async function setCompanySaved(companyId, saved) {
    const before = ids;
    ids = new Set(ids);
    if (saved) ids.add(String(companyId));
    else ids.delete(String(companyId));
    emit();
    try {
        if (saved) await axiosInstance.put(`/company/saved/${companyId}`);
        else await axiosInstance.delete(`/company/saved/${companyId}`);
    } catch (error) {
        ids = before;
        emit();
        throw error;
    }
}

/** Is this company saved? (true / false; loads the list the first time). */
export function useIsCompanySaved(companyId) {
    useEffect(() => {
        loadSavedCompanyIds();
    }, []);
    return useSyncExternalStore(subscribe, () => ids.has(String(companyId)));
}
