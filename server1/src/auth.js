// JWT helpers + Express auth middleware
import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "supersecret_change_me";

export function signToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "7d" });
}

export function verifyToken(token) {
  return jwt.verify(token, SECRET);
}

// Protect a route. The gateway also validates JWT, but server1 re-checks so it
// is safe even if called directly inside the compose network.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}
