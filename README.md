# Navbat.uz — Online Queue Booking System

Klinika, bank, salon va davlat xizmatlari uchun onlayn navbat band qilish tizimi.
An online queue booking system for clinics, banks, salons and government services in Uzbekistan.

Full-stack **microservice** monorepo: Next.js + Express Gateway + Express/Socket.io + FastAPI/GraphQL + 2×PostgreSQL + Redis, all in Docker.

---

## 🏗 Architecture / Arxitektura

```
                ┌─────────────┐
   Browser ───▶ │   Client    │  Next.js 14 (App Router, TanStack Query,
                │   :3000     │  Zustand, socket.io-client, Tailwind)
                └──────┬──────┘
                       │ REST + GraphQL + WebSocket
                       ▼
                ┌─────────────┐
                │   Gateway   │  Express reverse proxy + JWT verify
                │   :8080     │  /api → server1, /graphql → server2,
                └──┬───────┬──┘  /socket.io → server1 (ws upgrade)
                   │       │
         REST/WS   │       │  GraphQL
                   ▼       ▼
        ┌────────────────┐  ┌────────────────┐
        │   Server 1     │  │   Server 2     │
        │   :4000        │◀▶│   :5000        │
        │ Express+Socket │  │ FastAPI +      │
        │ Prisma + Redis │  │ Strawberry GQL │
        │ REST API       │  │ SQLAlchemy     │
        └───┬────────┬───┘  └───────┬────────┘
            │        │              │
        ┌───▼──┐ ┌───▼───┐     ┌────▼─────┐
        │Redis │ │Postgres│     │Postgres │
        │:6379 │ │  #1     │     │  #2      │
        └──────┘ │navbat_  │     │navbat_   │
                 │main     │     │notify    │
                 │:5432    │     │:5433     │
                 └─────────┘     └──────────┘
```

**Microservice communication (Server 1 ↔ Server 2):**
- **Redis pub/sub** on channel `notifications` (Server 1 publishes, Server 2 subscribes)
- **HTTP** `POST /internal/notify` (direct internal REST call)

When a booking is **created** or the queue is **advanced**, Server 1 emits a Socket.io
event to the browser *and* notifies Server 2, which records a `Notification` and
rolls up `Analytics`.

---

## 📦 Services & Ports

| Service     | Port | Stack                                             |
|-------------|------|---------------------------------------------------|
| client      | 3000 | Next.js 14, TanStack Query, Zustand, Tailwind     |
| gateway     | 8080 | Express, http-proxy-middleware, JWT               |
| server1     | 4000 | Express, Socket.io, Prisma, Redis (REST)          |
| server2     | 5000 | FastAPI, Strawberry GraphQL, SQLAlchemy           |
| postgres1   | 5432 | PostgreSQL (DB `navbat_main`)                     |
| postgres2   | 5433 | PostgreSQL (DB `navbat_notify`)                   |
| redis       | 6379 | Redis (queue + pub/sub)                           |

---

## 🚀 Quick start / Tez ishga tushirish

```bash
# 1. Go to the project
cd navbat-uz

# 2. Create the env file (defaults already work for local dev)
cp .env.example .env

# 3. Build & start everything
docker-compose up --build
```

That's it. On boot, **Server 1** automatically:
- syncs the Prisma schema to PostgreSQL #1 via `prisma db push` (creates all tables)
- runs the **seed script** (1 business, 2 services, 1 client + 1 owner)

**Server 2** automatically creates its SQLAlchemy tables on startup.

Open:
- Client UI → http://localhost:3000
- GraphQL Playground → http://localhost:8080/graphql (via gateway) or http://localhost:5000/graphql
- Gateway health → http://localhost:8080/health

> Windows PowerShell: use `Copy-Item .env.example .env` instead of `cp`.

---

## 🔑 Demo accounts (from seed)

| Role     | Phone           | Password    |
|----------|-----------------|-------------|
| client   | +998907778899   | password123 |
| business | +998901112233   | password123 |

---

## 🛠 Migrations / Migratsiya

Migrations run **automatically** in the container. To run them manually:

```bash
# Generate Prisma client + create a migration locally
docker-compose exec server1 npx prisma migrate dev --name init

# Apply migrations (production style)
docker-compose exec server1 npx prisma migrate deploy

# Or push schema without migration history
docker-compose exec server1 npx prisma db push

# Re-run the seed
docker-compose exec server1 npm run seed
```

Server 2 (SQLAlchemy) creates tables via `Base.metadata.create_all()` on startup —
no manual step needed.

---

## 🌐 API examples

### REST (через gateway :8080)

```bash
# Register
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"phone":"+998900000001","name":"Test","password":"pass1234","role":"client"}'

# Login → returns { token, user }
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"+998907778899","password":"password123"}'

# List businesses + services (public)
curl http://localhost:8080/api/business

# Create a booking (needs JWT)
curl -X POST http://localhost:8080/api/bookings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"serviceId":"<SERVICE_ID>"}'

# Booking status
curl http://localhost:8080/api/bookings/<BOOKING_ID> \
  -H "Authorization: Bearer <TOKEN>"

# Business queue (public)
curl http://localhost:8080/api/business/<BUSINESS_ID>/queue

# Advance the queue (business)
curl -X POST http://localhost:8080/api/business/queue/next \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"businessId":"<BUSINESS_ID>"}'
```

### GraphQL (Server 2, via gateway :8080/graphql)

```graphql
# Query analytics for a business
query {
  analytics(businessId: "<BUSINESS_ID>") {
    totalClients
    avgWaitMin
    date
  }
}

# Notifications for a booking
query {
  notifications(bookingId: "<BOOKING_ID>") {
    id
    type
    status
    sentAt
  }
}

# Mock send a notification
mutation {
  sendNotification(bookingId: "<BOOKING_ID>", type: "sms") {
    id
    status
  }
}
```

```bash
curl -X POST http://localhost:8080/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"query{ analytics(businessId:\"<BID>\"){ totalClients avgWaitMin } }"}'
```

---

## 🔌 Socket.io events

Client connects to `:8080/socket.io` (proxied to server1). Join a business room:

```js
socket.emit("join:business", businessId);

socket.on("queue:update", (d) => { /* { current, waiting, queue } */ });
socket.on("queue:your-turn", (d) => { /* your turn is near */ });
```

---

## 📁 Project structure

```
navbat-uz/
├── docker-compose.yml      # all 7 services
├── .env.example
├── README.md
├── client/                 # Next.js 14
│   ├── app/                # login, register, services, booking/[id], dashboard
│   ├── lib/                # api.ts (REST+GraphQL), socket.ts
│   └── store/auth.ts       # Zustand JWT store
├── gateway/                # Express reverse proxy + JWT
│   └── src/index.js
├── server1/                # Express + Socket.io + Prisma + Redis
│   ├── prisma/schema.prisma
│   └── src/
│       ├── index.js        # REST + Socket.io
│       ├── redis.js        # queue helpers + pub/sub
│       ├── routes/         # auth, bookings, business
│       ├── notify.js       # → Server 2 (Redis + HTTP)
│       └── seed.js
└── server2/                # FastAPI + SQLAlchemy + Strawberry GraphQL
    └── app/
        ├── main.py         # FastAPI + GraphQL + /internal/notify
        ├── models.py       # Notification, Analytics
        ├── schema.py       # GraphQL Query/Mutation
        ├── service.py      # mock SMS send + analytics
        └── redis_listener.py
```

---

## 🧱 Data models

**Server 1 (Prisma / `navbat_main`):** User, Business, Service, Booking
**Server 2 (SQLAlchemy / `navbat_notify`):** Notification, Analytics

**Redis keys:**
- `queue:{businessId}` — ZSET of waiting booking ids (queue order)
- `queue:{businessId}:current` — current serving number
- `queue:{businessId}:seq` — monotonic queue-number counter

---

## 🧪 End-to-end test flow

1. Open http://localhost:3000 → **Roʻyxatdan oʻtish** or login as the demo client.
2. Go to **Xizmatlar** → click **Navbatga yozilish** on a service → you land on the live booking page.
3. In another tab, login as the **business** owner → **Dashboard** → click **Keyingi mijoz →**.
4. Watch the client booking page update **live** (Socket.io) and analytics tick up (GraphQL → Server 2).

---

## ⚙️ Useful commands

```bash
docker-compose up --build         # start everything
docker-compose up -d --build      # detached
docker-compose logs -f server1    # follow a service's logs
docker-compose exec server1 npm run seed
docker-compose down               # stop
docker-compose down -v            # stop + wipe volumes (fresh DB)
```

---

## 🔐 Environment variables

See `.env.example`. Key ones:

| Variable                  | Purpose                                   |
|---------------------------|-------------------------------------------|
| `JWT_SECRET`              | Shared HS256 secret (gateway+server1+2)   |
| `POSTGRES1_*`             | Server 1 database credentials             |
| `POSTGRES2_*`             | Server 2 database credentials             |
| `NEXT_PUBLIC_GATEWAY_URL` | Browser → gateway base URL                |
| `NEXT_PUBLIC_SOCKET_URL`  | Browser → socket.io base URL              |
| `NOTIFICATIONS_CHANNEL`   | Redis pub/sub channel name                |

All DB/Redis URLs use **compose service names** as hosts (`postgres1`, `postgres2`, `redis`, `server1`, `server2`) — never `localhost` inside containers.
