import { io } from "socket.io-client";

import axiosInstance from "../api/axiosInstance";

const SOCKET_URL =
    import.meta.env.VITE_SOCKET_URL || "http://localhost:3000";

// The socket server is on another address than the site, so the browser may
// not send the login cookie (incognito, Safari...). Each connection asks the
// API (same address as the site) for a short ticket and sends it.
export const socket = io(SOCKET_URL, {
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket", "polling"],
    auth: (callback) => {
        axiosInstance
            .get("/auth/socket-token")
            .then(({ data }) => callback({ token: data?.token || "" }))
            .catch(() => callback({}));
    },
});
export const connectSocket = () => {
    if (!socket.connected) {
        socket.connect();
    }
};

export const disconnectSocket = () => {
    if (socket.connected) {
        socket.disconnect();
    }
};