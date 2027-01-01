import { io } from "socket.io-client";

export const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export const socket = io(API, { autoConnect: false });
