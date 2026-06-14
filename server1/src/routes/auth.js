// REST: /api/auth/*
import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../prisma.js";
import { signToken } from "../auth.js";

const router = Router();

// POST /api/auth/register  { phone, name, password, role }
router.post("/register", async (req, res) => {
  try {
    const { phone, name, password, role } = req.body;
    if (!phone || !name || !password) {
      return res.status(400).json({ error: "phone, name, password required" });
    }
    const exists = await prisma.user.findUnique({ where: { phone } });
    if (exists) return res.status(409).json({ error: "Phone already registered" });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        phone,
        name,
        passwordHash,
        role: role === "business" ? "business" : "client",
      },
    });

    const token = signToken({ sub: user.id, phone: user.phone, role: user.role });
    res.status(201).json({
      token,
      user: { id: user.id, phone: user.phone, name: user.name, role: user.role },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Registration failed" });
  }
});

// POST /api/auth/login  { phone, password }  → JWT
router.post("/login", async (req, res) => {
  try {
    const { phone, password } = req.body;
    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = signToken({ sub: user.id, phone: user.phone, role: user.role });
    res.json({
      token,
      user: { id: user.id, phone: user.phone, name: user.name, role: user.role },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Login failed" });
  }
});

export default router;
