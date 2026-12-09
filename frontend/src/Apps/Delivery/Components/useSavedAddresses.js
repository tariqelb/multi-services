// src/Apps/Delivery/Components/useSavedAddresses.js
// The client's saved addresses (GET/POST/DELETE /api/courier/addresses).

import { useCallback, useEffect, useState } from "react";

import axiosInstance from "../../../api/axiosInstance";

const PLACE_KEYS = ["city", "address", "lat", "lng", "contactName", "contactPhone"];

/** Only the place fields of a saved address (to fill a form place). */
export const placeOf = (item) => Object.fromEntries(PLACE_KEYS.map((key) => [key, item[key] ?? (key === "lat" || key === "lng" ? null : "")]));

export default function useSavedAddresses() {
    const [addresses, setAddresses] = useState([]);
    const [max, setMax] = useState(10);

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/courier/addresses")
            .then(({ data }) => {
                if (cancelled) return;
                setAddresses(data.addresses || []);
                if (data.max) setMax(data.max);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const save = useCallback(async (place) => {
        const { data } = await axiosInstance.post("/courier/addresses", place);
        setAddresses((current) => [data.address, ...current]);
        return data.address;
    }, []);

    const remove = useCallback(async (item) => {
        setAddresses((current) => current.filter((entry) => entry.id !== item.id));
        try {
            await axiosInstance.delete(`/courier/addresses/${item.id}`);
        } catch {
            setAddresses((current) => [item, ...current]);
        }
    }, []);

    const markUsed = useCallback((item) => {
        axiosInstance.post(`/courier/addresses/${item.id}/used`).catch(() => {});
    }, []);

    return { addresses, full: addresses.length >= max, save, remove, markUsed };
}
