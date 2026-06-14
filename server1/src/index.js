// Server 1 entrypoint — Express REST API + Socket.io + Prisma + Redis
import http from "http";
import express from "express";
import cors from "cors";
import { Server as SocketServer } from "socket.io";

import { connectRedis } from "./redis.js";
import { setIo } from "./socket.js";
import authRouter from "./routes/auth.js";
import bookingsRouter from "./routes/bookings.js";
import businessRouter from "./routes/business.js";

const PORT = process.env.PORT || 4000;

const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (_req, res) => res.json({ ok: true, service: "server1" }));

// REST routes
app.use("/api/auth", authRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/business", businessRouter);

// HTTP + Socket.io share one server (so the gateway can proxy upgrades)
const server = http.createServer(app);
const io = new SocketServer(server, {
  cors: { origin: "*" },
  path: "/socket.io",
});
setIo(io);

io.on("connection", (socket) => {
  console.log("[socket] connected", socket.id);

  // Clients join a business room to receive queue updates
  socket.on("join:business", (businessId) => {
    socket.join(`business:${businessId}`);
    console.log(`[socket] ${socket.id} joined business:${businessId}`);
  });

  socket.on("leave:business", (businessId) => {
    socket.leave(`business:${businessId}`);
  });

  socket.on("disconnect", () => console.log("[socket] disconnected", socket.id));
});

async function start() {
  await connectRedis();
  server.listen(PORT, () => {
    console.log(`[server1] REST + Socket.io listening on :${PORT}`);
  });
}

start().catch((e) => {
  console.error("[server1] failed to start", e);
  process.exit(1);
});
