// Redis clients. We keep separate connections for normal commands and for
// pub/sub, because a subscriber connection cannot issue regular commands.
import { createClient } from "redis";

const url = process.env.REDIS_URL || "redis://redis:6379";

export const redis = createClient({ url });
export const pubClient = createClient({ url });   // publishes notifications
export const subClient = createClient({ url });   // (reserved for future subs)

redis.on("error", (e) => console.error("[redis] error", e.message));
pubClient.on("error", (e) => console.error("[redis:pub] error", e.message));
subClient.on("error", (e) => console.error("[redis:sub] error", e.message));

export async function connectRedis() {
  await Promise.all([redis.connect(), pubClient.connect(), subClient.connect()]);
  console.log("[redis] connected");
}

// ---- Queue helpers (Redis sorted set keyed by businessId) ----

// queue:{businessId}         -> ZSET of booking ids, score = queueNumber
// queue:{businessId}:current -> last served queue number
const queueKey = (b) => `queue:${b}`;
const currentKey = (b) => `queue:${b}:current`;

// Atomically assign the next queue number for a business and push the
// booking id onto the sorted set. Returns the assigned queue number.
export async function enqueueBooking(businessId, bookingId) {
  const seqKey = `queue:${businessId}:seq`;
  const queueNumber = await redis.incr(seqKey); // monotonically increasing
  await redis.zAdd(queueKey(businessId), { score: queueNumber, value: bookingId });
  return queueNumber;
}

// Remove a booking from the waiting queue (cancellation).
export async function removeFromQueue(businessId, bookingId) {
  await redis.zRem(queueKey(businessId), bookingId);
}

// Return ordered list of waiting booking ids.
export async function getQueue(businessId) {
  return redis.zRange(queueKey(businessId), 0, -1);
}

// Advance the queue: pop the lowest queue number, mark it current.
// Returns { servedBookingId, currentNumber, nextBookingId }.
export async function advanceQueue(businessId) {
  const head = await redis.zRange(queueKey(businessId), 0, 0);
  const servedBookingId = head[0] || null;
  if (servedBookingId) {
    await redis.zRem(queueKey(businessId), servedBookingId);
  }
  const currentNumber = await redis.incr(currentKey(businessId));
  const nextArr = await redis.zRange(queueKey(businessId), 0, 0);
  const nextBookingId = nextArr[0] || null;
  return { servedBookingId, currentNumber, nextBookingId };
}

export async function getCurrentNumber(businessId) {
  const v = await redis.get(currentKey(businessId));
  return v ? parseInt(v, 10) : 0;
}
