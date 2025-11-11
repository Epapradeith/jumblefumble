// utils/socketClient.js
import { io } from "socket.io-client";

const URL = "https://jumblefumblebackend.onrender.com"; // Render backend URL

const socket = io(URL, {
  transports: ["websocket"], // avoid long-polling
  reconnectionAttempts: 5,   // optional
});

export default socket;
