// src/Apps/DailyWorker/statsTracking.js
//
// Tells the server when a call / WhatsApp button is pressed (admin
// Daily worker › Statistics). Views and searches are counted by the server.
// Fire and forget: never blocks or breaks a page.
//   trackWorkerContact("worker" | "material" | "wanted", id, "phone" | "whatsapp")

import axiosInstance from "../../api/axiosInstance";

export const trackWorkerContact = (itemType, itemId, channel) => {
    if (!itemId) return;
    axiosInstance.post("/workers/stats/contact", { itemType, itemId, channel }).catch(() => {});
};
