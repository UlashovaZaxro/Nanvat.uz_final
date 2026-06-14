// REST: /api/bookings/*
import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../auth.js";
import { enqueueBooking, removeFromQueue, getQueue, getCurrentNumber } from "../redis.js";
import { emitToBusiness } from "../socket.js";
import { notifyServer2 } from "../notify.js";

const router = Router();

// How many people ahead before we tell a user "your turn is near".
const NEAR_THRESHOLD = 2;

// POST /api/bookings  { serviceId, scheduledAt? }
// Creates a booking, assigns a queue number via Redis, emits socket event,
// and notifies Server 2 (microservice call).
router.post("/", requireAuth, async (req, res) => {
  try {
    const { serviceId, scheduledAt } = req.body;
    const userId = req.user.sub;

    const service = await prisma.service.findUnique({
      where: { id: serviceId },
      include: { business: true },
    });
    if (!service) return res.status(404).json({ error: "Service not found" });

    const businessId = service.businessId;

    // Create booking first (queueNumber filled right after via Redis)
    const booking = await prisma.booking.create({
      data: {
        userId,
        serviceId,
        queueNumber: 0,
        status: "waiting",
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
      },
    });

    // Assign queue number atomically through Redis, persist back to DB
    const queueNumber = await enqueueBooking(businessId, booking.id);
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { queueNumber },
    });

    // Live update to everyone watching this business queue
    const queue = await getQueue(businessId);
    const current = await getCurrentNumber(businessId);
    emitToBusiness(businessId, "queue:update", {
      businessId,
      current,
      waiting: queue.length,
      queue,
    });

    // Microservice → Server 2 (Redis pub/sub + HTTP)
    await notifyServer2({
      event: "booking.created",
      bookingId: updated.id,
      businessId,
      userId,
      queueNumber,
      type: "sms",
    });

    res.status(201).json(updated);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not create booking" });
  }
});

// GET /api/bookings/:id  → booking status (+ position in queue)
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { service: { include: { business: true } } },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    const businessId = booking.service.businessId;
    const current = await getCurrentNumber(businessId);
    const peopleAhead = Math.max(0, booking.queueNumber - current - 1);

    res.json({ ...booking, current, peopleAhead });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not fetch booking" });
  }
});

// DELETE /api/bookings/:id  → cancel
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: { service: true },
    });
    if (!booking) return res.status(404).json({ error: "Booking not found" });
    if (booking.userId !== req.user.sub && req.user.role !== "business") {
      return res.status(403).json({ error: "Not allowed" });
    }

    const businessId = booking.service.businessId;
    await removeFromQueue(businessId, booking.id);
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { status: "cancelled" },
    });

    const queue = await getQueue(businessId);
    const current = await getCurrentNumber(businessId);
    emitToBusiness(businessId, "queue:update", {
      businessId,
      current,
      waiting: queue.length,
      queue,
    });

    res.json(updated);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not cancel booking" });
  }
});

export { router as bookingsRouter, NEAR_THRESHOLD };
export default router;
