# 🚀 Navbat.uz — To'liq ishga tushirish yo'riqnomasi

Bu fayl loyihani **noldan** ishga tushirish uchun barcha qadamlarni o'z ichiga oladi.
This file contains every step to run the project **from zero**.

---

## 1. Talablar / Requirements

Kompyuteringizda quyidagilar o'rnatilgan bo'lishi kerak:

| Dastur | Versiya | Tekshirish |
|--------|---------|------------|
| **Docker Desktop** | so'nggi | `docker --version` |
| **Docker Compose** | v2+ | `docker compose version` |

> ❗ Boshqa hech narsa kerak emas — Node.js, Python, PostgreSQL, Redis'ni
> alohida o'rnatish **shart emas**. Hammasi Docker konteynerlari ichida ishlaydi.

Docker Desktop **ishga tushgan** bo'lishi kerak (Linux engine rejimida).
Windows'da: Docker Desktop dasturini oching va belgisi yashil bo'lguncha kuting.

---

## 2. Ishga tushirish (3 qadam) / Run in 3 steps

PowerShell (Windows) yoki Terminal (Mac/Linux) oching va loyiha papkasiga kiring:

### Windows (PowerShell):
```powershell
cd navbat-uz
Copy-Item .env.example .env
docker compose up --build
```

### Mac / Linux (bash):
```bash
cd navbat-uz
cp .env.example .env
docker compose up --build
```

Birinchi marta ishga tushganda Docker barcha image'larni yuklab oladi va
dependency'larni o'rnatadi — bu **3–7 daqiqa** vaqt olishi mumkin. Sabr qiling.

Orqa fonda ishga tushirish uchun `-d` qo'shing:
```bash
docker compose up --build -d
```

---

## 3. Avtomatik sodir bo'ladigan narsalar / What happens automatically

Ishga tushganda hech narsa qo'lda qilish **shart emas**:

- ✅ **Server 1** — Prisma sxemasini PostgreSQL #1 ga yuklaydi (`prisma db push`),
  barcha jadvallarni yaratadi
- ✅ **Server 1** — seed skriptini ishga tushiradi (1 biznes, 2 xizmat,
  1 mijoz + 1 biznes egasi)
- ✅ **Server 2** — SQLAlchemy jadvallarini yaratadi va Redis kanaliga ulanadi

---

## 4. Manzillar / URLs

Hammasi ishga tushgach quyidagilarni oching:

| Nima | Manzil |
|------|--------|
| 🖥️ **Veb-sayt (Client)** | http://localhost:3000 |
| 🔌 **Gateway health** | http://localhost:8080/health |
| 📊 **GraphQL Playground** | http://localhost:8080/graphql |
| 🟢 **Server 1 health** | http://localhost:4000/health |
| 🟣 **Server 2 health** | http://localhost:5000/health |

---

## 5. Demo loginlar / Demo accounts

Seed orqali avtomatik yaratiladi:

| Rol | Telefon | Parol |
|-----|---------|-------|
| 👤 Mijoz (client) | `+998907778899` | `password123` |
| 🏢 Biznes (business) | `+998901112233` | `password123` |

---

## 6. To'liq jonli test / Full live demo

1. http://localhost:3000 ni oching → **Kirish** → mijoz hisobi bilan kiring.
2. **Xizmatlar** sahifasiga o'ting → biror xizmatda **Navbatga yozilish** ni bosing.
   → Sizni jonli navbat sahifasiga olib o'tadi (raqamingiz ko'rinadi).
3. **Boshqa brauzer oynasida** biznes egasi bilan kiring → **Dashboard** →
   **Keyingi mijoz →** tugmasini bosing.
4. Mijoz sahifasi **real vaqtda** yangilanadi (Socket.io), analitika esa
   GraphQL (Server 2) orqali o'sib boradi.

---

## 7. Foydali buyruqlar / Useful commands

```bash
docker compose up --build          # hammasini ishga tushirish
docker compose up --build -d       # orqa fonda
docker compose ps                  # konteynerlar holati
docker compose logs -f server1     # bitta servis loglarini kuzatish
docker compose logs -f             # barcha loglar
docker compose exec server1 npm run seed   # qayta seed qilish
docker compose restart gateway     # bitta servisni qayta yuklash
docker compose down                # to'xtatish
docker compose down -v             # to'xtatish + bazani tozalash (toza start)
```

---

## 8. Migratsiya (qo'lda) / Migrations (manual)

Migratsiya avtomatik ishlaydi. Qo'lda bajarish uchun:

```bash
# Prisma client generatsiya + lokal migratsiya yaratish
docker compose exec server1 npx prisma migrate dev --name init

# Sxemani bazaga yuklash (migratsiyasiz)
docker compose exec server1 npx prisma db push

# Seed'ni qayta ishga tushirish
docker compose exec server1 npm run seed
```

Server 2 (SQLAlchemy) jadvallari startda avtomatik yaratiladi — qo'lda qadam kerak emas.

---

## 9. API misollari / API examples

### REST (gateway :8080 orqali)
```bash
# Login → JWT qaytaradi
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"+998907778899","password":"password123"}'

# Bizneslar ro'yxati (ochiq)
curl http://localhost:8080/api/business

# Navbatga yozilish (JWT kerak)
curl -X POST http://localhost:8080/api/bookings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"serviceId":"<SERVICE_ID>"}'

# Navbatni surish (biznes)
curl -X POST http://localhost:8080/api/business/queue/next \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <TOKEN>" \
  -d '{"businessId":"<BUSINESS_ID>"}'
```

### GraphQL (gateway :8080/graphql orqali)
```graphql
query {
  analytics(businessId: "<BUSINESS_ID>") { totalClients avgWaitMin date }
  notifications(bookingId: "<BOOKING_ID>") { type status }
}

mutation {
  sendNotification(bookingId: "<BOOKING_ID>", type: "sms") { id status }
}
```

---

## 10. Muammolarni hal qilish / Troubleshooting

**❌ "Cannot connect to the Docker daemon"**
→ Docker Desktop ishga tushmagan. Uni oching va yashil bo'lguncha kuting.

**❌ Portlar band (3000, 8080, 5432, ...)**
→ O'sha portlarni ishlatayotgan dasturlarni yoping yoki
   `docker-compose.yml` dagi `ports` ni o'zgartiring.

**❌ Birinchi start sekin**
→ Bu normal. Docker image'larni yuklab oladi. Faqat birinchi martada sekin.

**❌ Baza buzilgan / qayta boshlamoqchiman**
→ `docker compose down -v` (volumelarni o'chiradi) keyin yana `docker compose up --build`.

**❌ Konteyner xato bilan to'xtadi**
→ `docker compose logs <servis_nomi>` orqali xatoni ko'ring.

---

## 11. Arxitektura eslatmasi / Architecture note

```
Client (:3000) → Gateway (:8080) → Server1 (:4000, REST+Socket) ↔ Server2 (:5000, GraphQL)
                                         │                              │
                                  Redis + Postgres1              Postgres2
```

- Server1 ↔ Server2 mikroservis aloqasi: **Redis pub/sub** (`notifications` kanali)
  **va** **HTTP** (`POST /internal/notify`).
- Konteynerlar ichida xostlar — `localhost` emas, balki **servis nomlari**
  (`postgres1`, `postgres2`, `redis`, `server1`, `server2`).

To'liq texnik tafsilotlar uchun **README.md** ga qarang.
For full technical details see **README.md**.
```
