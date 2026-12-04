import { io } from "socket.io-client";

import axiosInstance from "../api/axiosInstance";
import { getAuthToken } from "../api/authToken";

const SOCKET_URL =
    import.meta.env.VITE_SOCKET_URL || "http://localhost:3000";

// The socket server is on another site than the frontend: browsers may not
// send the login cookie (incognito, Safari...). Each connection sends the
// login token, or asks the API for a short ticket.
export const socket = io(SOCKET_URL, {
    autoConnect: false,
    withCredentials: true,
    transports: ["websocket", "polling"],
    auth: (callback) => {
        const token = getAuthToken();
        if (token) return callback({ token });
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