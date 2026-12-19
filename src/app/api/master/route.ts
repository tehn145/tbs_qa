import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionFromCookies, isAdmin } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const state = readStore();
  return NextResponse.json({
    workshops: [...state.workshops].sort((a, b) => a.sortOrder - b.sortOrder),
    lines: state.lines,
    stages: [...state.stages].sort((a, b) => a.sortOrder - b.sortOrder),
    defectCategories: [...state.defectCategories].sort((a, b) => a.sortOrder - b.sortOrder),
    defectCodes: state.defectCodes,
    exchangeRateVnd: state.exchangeRateVnd,
    chainKpis: state.chainKpis,
  });
}

const WorkshopCreateSchema = z.object({
  entity: z.literal("workshop"),
  code: z.string().min(2).max(16),
  name: z.string().min(2).max(80),
  defectTargetPct: z.number().min(0.1).max(20).default(2),
  rftTargetPct: z.number().min(50).max(100).default(98),
  rftWarningPct: z.number().min(40).max(99).default(96),
});

const LineCreateSchema = z.object({
  entity: z.literal("line"),
  workshopId: z.string().min(1),
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(80),
});

const StageCreateSchema = z.object({
  entity: z.literal("stage"),
  workshopId: z.string().min(1),
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(100),
});

const DefectCreateSchema = z.object({
  entity: z.literal("defect"),
  categoryId: z.string().min(1),
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(120),
  defaultSeverity: z.enum(["MINOR", "MAJOR", "CRITICAL"]),
  applicableWorkshopIds: z.array(z.string()).default([]),
});

const CreateSchema = z.discriminatedUnion("entity", [
  WorkshopCreateSchema,
  LineCreateSchema,
  StageCreateSchema,
  DefectCreateSchema,
]);

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) {
    return NextResponse.json({ error: "Chỉ Quản lý Hệ thống (Admin) mới có quyền cấu hình Master Data." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  const d = parsed.data;
  let created: unknown = null;

  if (d.entity === "workshop") {
    created = {
      id: `ws-${Date.now()}`,
      code: d.code.toUpperCase(),
      name: d.name,
      sortOrder: state.workshops.length + 1,
      defectTargetPct: d.defectTargetPct,
      rftTargetPct: d.rftTargetPct,
      rftWarningPct: d.rftWarningPct,
      isActive: true,
    };
    state.workshops.push(created as typeof state.workshops[number]);
  } else if (d.entity === "line") {
    created = { id: `ln-${Date.now()}`, workshopId: d.workshopId, code: d.code.toUpperCase(), name: d.name, isActive: true };
    state.lines.push(created as typeof state.lines[number]);
  } else if (d.entity === "stage") {
    created = {
      id: `sg-${Date.now()}`,
      workshopId: d.workshopId,
      code: d.code.toUpperCase(),
      name: d.name,
      sortOrder: state.stages.length + 1,
      isActive: true,
    };
    state.stages.push(created as typeof state.stages[number]);
  } else {
    created = {
      id: `df-${Date.now()}`,
      categoryId: d.categoryId,
      code: d.code.toUpperCase(),
      name: d.name,
      defaultSeverity: d.defaultSeverity,
      applicableWorkshopIds: d.applicableWorkshopIds.length > 0 ? d.applicableWorkshopIds : state.workshops.map((w) => w.id),
      isActive: true,
    };
    state.defectCodes.push(created as typeof state.defectCodes[number]);
  }

  appendAuditLog(state, {
    entityType: "MASTER",
    entityId: d.entity,
    action: "CREATE",
    actorId: session.userId,
    actorName: session.fullName,
    actorRole: session.role,
    afterData: created,
    reason: `Admin thêm mới danh mục động (${d.entity})`,
  });
  persistStore(state);
  return NextResponse.json({ item: created }, { status: 201 });
}
