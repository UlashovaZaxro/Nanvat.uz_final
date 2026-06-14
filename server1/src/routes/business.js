// REST: /api/business/*
import { Router } from "express";
import { prisma } from "../prisma.js";
import { requireAuth } from "../auth.js";
import { advanceQueue, getQueue, getCurrentNumber } from "../redis.js";
import { emitToBusiness } from "../socket.js";
import { notifyServer2 } from "../notify.js";

const router = Router();
const NEAR_THRESHOLD = 2;

// GET /api/business  → list businesses + their services (public catalog)
router.get("/", async (_req, res) => {
  try {
    const businesses = await prisma.business.findMany({
      include: { services: true },
    });
    res.json(businesses);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not list businesses" });
  }
});

// GET /api/business/:id/queue  → current serving number + waiting bookings
router.get("/:id/queue", async (req, res) => {
  try {
    const businessId = req.params.id;
    const queueIds = await getQueue(businessId);
    const current = await getCurrentNumber(businessId);

    const bookings = await prisma.booking.findMany({
      where: { id: { in: queueIds.length ? queueIds : ["__none__"] } },
      include: { user: { select: { name: true, phone: true } }, service: true },
      orderBy: { queueNumber: "asc" },
    });

    res.json({ businessId, current, waiting: queueIds.length, bookings });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not fetch queue" });
  }
});

// POST /api/business/queue/next  { businessId }
// Advances the queue, emits socket events, notifies Server 2.
router.post("/queue/next", requireAuth, async (req, res) => {
  try {
    const { businessId } = req.body;
    if (!businessId) return res.status(400).json({ error: "businessId required" });

    const { servedBookingId, currentNumber, nextBookingId } = await advanceQueue(businessId);

    // Mark the served booking done
    if (servedBookingId) {
      await prisma.booking.update({
        where: { id: servedBookingId },
        data: { status: "done" },
      }).catch(() => {});
    }
    // Mark the next booking as serving
    if (nextBookingId) {
      await prisma.booking.update({
        where: { id: nextBookingId },
        data: { status: "serving" },
      }).catch(() => {});
    }

    const queue = await getQueue(businessId);

    // Broadcast new queue state
    emitToBusiness(businessId, "queue:update", {
      businessId,
      current: currentNumber,
      waiting: queue.length,
      queue,
    });

    // Tell the next few people their turn is near
    const upcoming = queue.slice(0, NEAR_THRESHOLD);
    if (upcoming.length) {
      emitToBusiness(businessId, "queue:your-turn", {
        businessId,
        current: currentNumber,
        upcomingBookingIds: upcoming,
      });
    }

    // Microservice → Server 2 (push notification for the now-serving client)
    if (servedBookingId) {
      await notifyServer2({
        event: "queue.advanced",
        bookingId: servedBookingId,
        businessId,
        currentNumber,
        type: "push",
      });
    }

    res.json({ businessId, current: currentNumber, servedBookingId, nextBookingId, waiting: queue.length });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not advance queue" });
  }
});

export default router;
