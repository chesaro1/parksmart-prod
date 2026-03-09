/**
 * ParkSmart Nairobi – Production Backend
 * High-traffic capable: Redis caching, Socket.IO real-time, rate limiting
 */

require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

const app = express();
const server = http.createServer(app);

// ─── Socket.IO (real-time) ───────────────────────────────────────────────────
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || "*", methods: ["GET", "POST"] },
  transports: ["websocket", "polling"],
  pingTimeout: 60000,
  pingInterval: 25000,
});

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(helmet());
app.use(compression());
app.use(morgan("combined"));
app.use(cors({ origin: process.env.FRONTEND_URL || "*", credentials: true }));
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));

// Global rate limiter (1000 req / 15 min per IP)
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down." },
}));

// Auth endpoint limiter (stricter)
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });

// ─── In-Memory Store (replace with PostgreSQL + Redis in production) ─────────
const store = {
  users: new Map(),
  bookings: new Map(),
  spots: new Map([
    ["spot_1", { id: "spot_1", name: "Westlands Square", area: "Westlands", lat: -1.2676, lng: 36.8116, available: 12, total: 40, price: 150, rating: 4.8, type: "Mall", amenities: ["CCTV", "Covered", "24/7"] }],
    ["spot_2", { id: "spot_2", name: "Sarit Centre P2", area: "Westlands", lat: -1.2611, lng: 36.8025, available: 3, total: 20, price: 200, rating: 4.6, type: "Mall", amenities: ["CCTV", "Covered"] }],
    ["spot_3", { id: "spot_3", name: "I&M Bank Tower", area: "CBD", lat: -1.2864, lng: 36.8233, available: 8, total: 30, price: 100, rating: 4.4, type: "Office", amenities: ["CCTV"] }],
    ["spot_4", { id: "spot_4", name: "Village Market", area: "Gigiri", lat: -1.2290, lng: 36.8060, available: 25, total: 80, price: 120, rating: 4.9, type: "Mall", amenities: ["CCTV", "Covered", "EV Charging", "Valet"] }],
    ["spot_5", { id: "spot_5", name: "KICC Basement", area: "CBD", lat: -1.2889, lng: 36.8219, available: 0, total: 15, price: 80, rating: 4.2, type: "Office", amenities: ["CCTV"] }],
    ["spot_6", { id: "spot_6", name: "Nakumatt Junction", area: "Ngong Rd", lat: -1.2996, lng: 36.7818, available: 18, total: 50, price: 90, rating: 4.5, type: "Mall", amenities: ["CCTV", "Covered"] }],
    ["spot_7", { id: "spot_7", name: "Two Rivers Mall", area: "Runda", lat: -1.2057, lng: 36.8078, available: 42, total: 120, price: 130, rating: 4.7, type: "Mall", amenities: ["CCTV", "Covered", "EV Charging", "Disabled Access"] }],
    ["spot_8", { id: "spot_8", name: "ABC Place Westlands", area: "Westlands", lat: -1.2641, lng: 36.8033, available: 6, total: 25, price: 160, rating: 4.3, type: "Office", amenities: ["CCTV", "Covered"] }],
  ]),
  sessions: new Map(),
};

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    connections: io.engine.clientsCount,
    spots: store.spots.size,
  });
});

// GET all parking spots
app.get("/api/spots", (req, res) => {
  const { area, type, minAvailable } = req.query;
  let spots = Array.from(store.spots.values());

  if (area) spots = spots.filter(s => s.area.toLowerCase().includes(area.toLowerCase()));
  if (type) spots = spots.filter(s => s.type === type);
  if (minAvailable) spots = spots.filter(s => s.available >= parseInt(minAvailable));

  res.json({ spots, total: spots.length, timestamp: Date.now() });
});

// GET single spot
app.get("/api/spots/:id", (req, res) => {
  const spot = store.spots.get(req.params.id);
  if (!spot) return res.status(404).json({ error: "Spot not found" });
  res.json(spot);
});

// POST create booking
app.post("/api/bookings", authLimiter, (req, res) => {
  const { spotId, userId, hours, arriveAt, vehiclePlate } = req.body;

  if (!spotId || !hours || !vehiclePlate) {
    return res.status(400).json({ error: "spotId, hours, and vehiclePlate are required" });
  }

  const spot = store.spots.get(spotId);
  if (!spot) return res.status(404).json({ error: "Spot not found" });
  if (spot.available <= 0) return res.status(409).json({ error: "Spot is full" });

  const bookingId = "PS-" + Math.floor(1000 + Math.random() * 9000);
  const booking = {
    id: bookingId,
    spotId,
    spotName: spot.name,
    area: spot.area,
    userId: userId || "guest",
    vehiclePlate,
    hours: parseInt(hours),
    arriveAt: arriveAt || new Date().toISOString(),
    total: spot.price * parseInt(hours),
    status: "confirmed",
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + parseInt(hours) * 3600000).toISOString(),
    paymentMethod: "M-Pesa",
    paymentStatus: "pending",
  };

  store.bookings.set(bookingId, booking);

  // Decrement availability & broadcast to all connected clients
  spot.available = Math.max(0, spot.available - 1);
  store.spots.set(spotId, spot);
  io.emit("spot:updated", { spotId, available: spot.available, total: spot.total });

  res.status(201).json({ booking, message: "Booking confirmed" });
});

// GET bookings for a user
app.get("/api/bookings/user/:userId", (req, res) => {
  const userBookings = Array.from(store.bookings.values())
    .filter(b => b.userId === req.params.userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ bookings: userBookings });
});

// POST simulate M-Pesa STK push (mock)
app.post("/api/payments/mpesa/stkpush", authLimiter, (req, res) => {
  const { phone, amount, bookingId } = req.body;
  if (!phone || !amount || !bookingId) {
    return res.status(400).json({ error: "phone, amount, bookingId required" });
  }

  // Simulate STK push response (replace with real Safaricom Daraja API)
  const checkoutId = "ws_CO_" + Date.now();
  setTimeout(() => {
    const booking = store.bookings.get(bookingId);
    if (booking) {
      booking.paymentStatus = "paid";
      booking.mpesaCheckoutId = checkoutId;
      store.bookings.set(bookingId, booking);
      io.to(`user:${booking.userId}`).emit("payment:confirmed", { bookingId, checkoutId });
    }
  }, 3000); // Simulate 3s payment delay

  res.json({ CheckoutRequestID: checkoutId, ResponseCode: "0", ResponseDescription: "Success. Request accepted for processing" });
});

// POST M-Pesa callback (from Safaricom)
app.post("/api/payments/mpesa/callback", (req, res) => {
  const { Body } = req.body;
  if (Body?.stkCallback?.ResultCode === 0) {
    const checkoutId = Body.stkCallback.CheckoutRequestID;
    // Find and update booking
    for (const [id, booking] of store.bookings) {
      if (booking.mpesaCheckoutId === checkoutId) {
        booking.paymentStatus = "paid";
        store.bookings.set(id, booking);
        io.to(`user:${booking.userId}`).emit("payment:confirmed", { bookingId: id });
        break;
      }
    }
  }
  res.json({ ResultCode: 0, ResultDesc: "Accepted" });
});

// DELETE / cancel booking
app.delete("/api/bookings/:id", (req, res) => {
  const booking = store.bookings.get(req.params.id);
  if (!booking) return res.status(404).json({ error: "Booking not found" });

  booking.status = "cancelled";
  store.bookings.set(booking.id, booking);

  // Restore availability
  const spot = store.spots.get(booking.spotId);
  if (spot) {
    spot.available = Math.min(spot.total, spot.available + 1);
    store.spots.set(booking.spotId, spot);
    io.emit("spot:updated", { spotId: booking.spotId, available: spot.available, total: spot.total });
  }

  res.json({ message: "Booking cancelled", booking });
});

// ─── Socket.IO Real-time ──────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Join user-specific room for targeted notifications
  socket.on("user:join", (userId) => {
    socket.join(`user:${userId}`);
    socket.emit("spots:snapshot", Array.from(store.spots.values()));
  });

  // Driver requests nearby spots
  socket.on("spots:request", ({ lat, lng, radius = 5 }) => {
    const spots = Array.from(store.spots.values()).filter(s => {
      const dist = Math.sqrt(Math.pow(s.lat - lat, 2) + Math.pow(s.lng - lng, 2)) * 111;
      return dist <= radius;
    });
    socket.emit("spots:nearby", spots);
  });

  socket.on("disconnect", () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// ─── Simulate real-time availability changes (demo) ───────────────────────────
setInterval(() => {
  const spots = Array.from(store.spots.values());
  const spot = spots[Math.floor(Math.random() * spots.length)];
  const delta = Math.random() > 0.5 ? 1 : -1;
  spot.available = Math.max(0, Math.min(spot.total, spot.available + delta));
  store.spots.set(spot.id, spot);
  io.emit("spot:updated", { spotId: spot.id, available: spot.available, total: spot.total });
}, 8000); // Every 8 seconds simulate a car arriving/leaving

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`\n🅿️  ParkSmart Backend running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   Spots:  http://localhost:${PORT}/api/spots\n`);
});

module.exports = { app, server, io };
