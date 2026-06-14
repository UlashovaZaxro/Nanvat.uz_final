// All API calls go through the gateway (:8080).
export const GATEWAY_URL =
  process.env.NEXT_PUBLIC_GATEWAY_URL || "http://localhost:8080";

function authHeaders(token?: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handle(res: Response) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

// ---------- REST (→ server1) ----------
export const api = {
  register: (data: { phone: string; name: string; password: string; role: string }) =>
    fetch(`${GATEWAY_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(handle),

  login: (data: { phone: string; password: string }) =>
    fetch(`${GATEWAY_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(handle),

  listBusinesses: () => fetch(`${GATEWAY_URL}/api/business`).then(handle),

  getQueue: (businessId: string) =>
    fetch(`${GATEWAY_URL}/api/business/${businessId}/queue`).then(handle),

  createBooking: (token: string, data: { serviceId: string; scheduledAt?: string }) =>
    fetch(`${GATEWAY_URL}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(token) },
      body: JSON.stringify(data),
    }).then(handle),

  getBooking: (token: string, id: string) =>
    fetch(`${GATEWAY_URL}/api/bookings/${id}`, { headers: authHeaders(token) }).then(handle),

  cancelBooking: (token: string, id: string) =>
    fetch(`${GATEWAY_URL}/api/bookings/${id}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }).then(handle),

  nextClient: (token: string, businessId: string) =>
    fetch(`${GATEWAY_URL}/api/business/queue/next`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders(token) },
      body: JSON.stringify({ businessId }),
    }).then(handle),
};

// ---------- GraphQL (→ server2) ----------
export async function gql<T = any>(query: string, variables?: Record<string, any>): Promise<T> {
  const res = await fetch(`${GATEWAY_URL}/graphql`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0]?.message || "GraphQL error");
  return json.data;
}
