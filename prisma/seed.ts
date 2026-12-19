import { PrismaClient } from "@prisma/client";
import { createSeedState } from "../src/lib/server/seed-data";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding TBS Group QMS (Trung tâm Giày Mẫu) into Supabase PostgreSQL...");
  const state = createSeedState();

  for (const w of state.workshops) {
    await prisma.workshop.upsert({
      where: { code: w.code },
      update: { name: w.name, sortOrder: w.sortOrder, rftTargetPct: w.rftTargetPct, rftWarningPct: w.rftWarningPct },
      create: w,
    });
  }

  for (const l of state.lines) {
    await prisma.line.upsert({
      where: { code: l.code },
      update: { name: l.name, workshopId: l.workshopId },
      create: l,
    });
  }

  for (const s of state.stages) {
    await prisma.stage.upsert({
      where: { code: s.code },
      update: { name: s.name, workshopId: s.workshopId, sortOrder: s.sortOrder },
      create: s,
    });
  }

  for (const c of state.defectCategories) {
    await prisma.defectCategory.upsert({
      where: { code: c.code },
      update: { name: c.name, sortOrder: c.sortOrder },
      create: c,
    });
  }

  for (const d of state.defectCodes) {
    await prisma.defectCode.upsert({
      where: { code: d.code },
      update: {
        name: d.name,
        defaultSeverity: d.defaultSeverity,
        applicableWorkshopIds: d.applicableWorkshopIds,
      },
      create: d,
    });
  }

  for (const u of state.users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, role: u.role, isActive: u.isActive },
      create: {
        id: u.id,
        employeeCode: u.employeeCode,
        fullName: u.fullName,
        email: u.email,
        passwordHash: u.passwordHash,
        role: u.role,
        isActive: u.isActive,
      },
    });
    for (const wsId of u.workshopIds) {
      await prisma.userWorkshop.upsert({
        where: { userId_workshopId: { userId: u.id, workshopId: wsId } },
        update: {},
        create: { userId: u.id, workshopId: wsId },
      });
    }
  }

  await prisma.systemSetting.upsert({
    where: { key: "exchange_rate_vnd" },
    update: { value: { rate: state.exchangeRateVnd } },
    create: { key: "exchange_rate_vnd", value: { rate: state.exchangeRateVnd } },
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
