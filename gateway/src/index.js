// Navbat.uz API Gateway
// Routes:
//   /api/*    → server1 (REST)         [JWT verified for protected routes]
//   /graphql  → server2/graphql        [GraphQL]
//   /socket.io→ server1 (ws upgrade)   [Socket.io]
//
// NOTE: proxies are mounted at the ROOT with `pathFilter` (not app.use("/api"))
// so the original path is preserved. Mounting with a path prefix makes Express
// strip it from req.url, which would forward "/graphql" as "/" and break the
// public-path check for "/api/auth/login".
import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import { createProxyMiddleware } from "http-proxy-middleware";

const PORT = process.env.PORT || 8080;
const SERVER1_URL = process.env.SERVER1_URL || "http://server1:4000";
const SERVER2_URL = process.env.SERVER2_URL || "http://server2:5000";
const JWT_SECRET = process.env.JWT_SECRET || "supersecret_change_me";

const app = express();
app.use(cors());

app.get("/health", (_req, res) => res.json({ ok: true, service: "gateway" }));

// Routes that do NOT require a token (matched against the full path).
const PUBLIC_PATHS = [
  /^\/api\/auth\/login$/,
  /^\/api\/auth\/register$/,
  /^\/api\/business$/,                 // public catalog
  /^\/api\/business\/[^/]+\/queue$/,   // public queue view
];

function isPublic(path) {
  return PUBLIC_PATHS.some((re) => re.test(path));
}

// JWT gate for /api/* (skips public paths). On success, forwards the decoded
// user downstream via x-user-* headers. Uses originalUrl because Express may
// have stripped the mount path from req.url/req.path.
function jwtGate(req, res, next) {
  const path = req.originalUrl.split("?")[0];
  if (isPublic(path) || req.method === "OPTIONS") return next();

  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const user = jwt.verify(token, JWT_SECRET);
    req.headers["x-user-id"] = user.sub || "";
    req.headers["x-user-role"] = user.role || "";
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// ---- GraphQL proxy → server2 (root-mounted, path preserved) ----
app.use(
  createProxyMiddleware({
    pathFilter: "/graphql",
    target: SERVER2_URL,
    changeOrigin: true,
  })
);

// ---- Socket.io proxy → server1 (with websocket upgrade) ----
const socketProxy = createProxyMiddleware({
  pathFilter: "/socket.io",
  target: SERVER1_URL,
  changeOrigin: true,
  ws: true,
});
app.use(socketProxy);

// ---- REST proxy → server1 (JWT-gated, path preserved) ----
app.use(jwtGate);
app.use(
  createProxyMiddleware({
    pathFilter: "/api",
    target: SERVER1_URL,
    changeOrigin: true,
  })
);

const server = app.listen(PORT, () => {
  console.log(`[gateway] listening on :${PORT}`);
  console.log(`[gateway] /api → ${SERVER1_URL}`);
  console.log(`[gateway] /graphql → ${SERVER2_URL}`);
  console.log(`[gateway] /socket.io → ${SERVER1_URL} (ws)`);
});

// Handle the HTTP→WS upgrade for Socket.io
server.on("upgrade", socketProxy.upgrade);
