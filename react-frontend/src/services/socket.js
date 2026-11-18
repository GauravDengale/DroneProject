import { io } from "socket.io-client";

// Connect to Flask-SocketIO backend on local port 5050
export const BACKEND_URL = "http://127.0.0.1:5050";

export const socket = io(BACKEND_URL, {
  transports: ["polling", "websocket"],
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});
