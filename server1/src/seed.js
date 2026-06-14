// Seed script — 1 business owner, 1 business, 2 services, 1 client user.
// Idempotent: safe to run on every container boot.
import bcrypt from "bcryptjs";
import { prisma } from "./prisma.js";

async function main() {
  console.log("[seed] starting…");

  const password = await bcrypt.hash("password123", 10);

  // Business owner
  const owner = await prisma.user.upsert({
    where: { phone: "+998901112233" },
    update: {},
    create: {
      phone: "+998901112233",
      name: "Owner Aziz",
      role: "business",
      passwordHash: password,
    },
  });

  // Client user
  await prisma.user.upsert({
    where: { phone: "+998907778899" },
    update: {},
    create: {
      phone: "+998907778899",
      name: "Client Dilnoza",
      role: "client",
      passwordHash: password,
    },
  });

  // Business (find-or-create by a stable name+owner)
  let business = await prisma.business.findFirst({
    where: { name: "Salomatlik Klinikasi", ownerId: owner.id },
  });
  if (!business) {
    business = await prisma.business.create({
      data: {
        name: "Salomatlik Klinikasi",
        category: "clinic",
        address: "Tashkent, Amir Temur ko'chasi 12",
        ownerId: owner.id,
      },
    });
  }

  // Two services (find-or-create by name within business)
  const services = [
    { name: "Terapevt qabuli", durationMin: 20, price: 80000 },
    { name: "Qon tahlili", durationMin: 10, price: 50000 },
  ];
  for (const s of services) {
    const existing = await prisma.service.findFirst({
      where: { name: s.name, businessId: business.id },
    });
    if (!existing) {
      await prisma.service.create({ data: { ...s, businessId: business.id } });
    }
  }

  console.log("[seed] done.");
  console.log("[seed] business id:", business.id);
  console.log("[seed] login: client +998907778899 / password123");
  console.log("[seed] login: owner  +998901112233 / password123");
}

main()
  .catch((e) => {
    console.error("[seed] error", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
