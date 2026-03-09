// src/services/api.js
import axios from "axios";
import { io } from "socket.io-client";

const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:4000";

// ─── Axios instance ───────────────────────────────────────────────────────────
export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: { "Content-Type": "application/json" },
});

// Auto-attach token if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("ps_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Socket.IO singleton ──────────────────────────────────────────────────────
let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(BASE_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}

// ─── Spots API ────────────────────────────────────────────────────────────────
export const spotsApi = {
  getAll: (params) => api.get("/api/spots", { params }).then(r => r.data),
  getOne: (id) => api.get(`/api/spots/${id}`).then(r => r.data),
};

// ─── Bookings API ─────────────────────────────────────────────────────────────
export const bookingsApi = {
  create: (data) => api.post("/api/bookings", data).then(r => r.data),
  getUserBookings: (userId) => api.get(`/api/bookings/user/${userId}`).then(r => r.data),
  cancel: (id) => api.delete(`/api/bookings/${id}`).then(r => r.data),
};

// ─── Payments API ─────────────────────────────────────────────────────────────
export const paymentsApi = {
  mpesaSTKPush: (data) => api.post("/api/payments/mpesa/stkpush", data).then(r => r.data),
};
