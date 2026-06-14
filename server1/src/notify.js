// Microservice communication to Server 2.
// We use BOTH paths required by the architecture:
//   1) Redis pub/sub on the `notifications` channel
//   2) Direct HTTP POST to server2's internal REST endpoint
import axios from "axios";
import { pubClient } from "./redis.js";

const CHANNEL = process.env.NOTIFICATIONS_CHANNEL || "notifications";
const SERVER2_URL = process.env.SERVER2_INTERNAL_URL || "http://server2:5000";

// Fire a notification event toward Server 2. Non-fatal: queue logic must not
// break if the notify service is temporarily down.
export async function notifyServer2(event) {
  const payload = JSON.stringify(event);

  // 1) publish to Redis channel
  try {
    await pubClient.publish(CHANNEL, payload);
  } catch (e) {
    console.error("[notify] redis publish failed:", e.message);
  }

  // 2) direct internal REST call
  try {
    await axios.post(`${SERVER2_URL}/internal/notify`, event, { timeout: 3000 });
  } catch (e) {
    console.error("[notify] http POST /internal/notify failed:", e.message);
  }
}
