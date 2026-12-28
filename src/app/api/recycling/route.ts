import { NextResponse } from "next/server";
import { z } from "zod";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";
import type { RecycleRecord } from "@/types/qms";

function isoWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const CreateSchema = z.object({
  recordDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  workshopId: z.string().min(1),
  styleCode: z.string().min(1),
  poNumber: z.string().min(1),
  issueSummary: z.string().min(3),
  inspectedQty: z.number().int().min(1),
  reworkQty: z.number().int().min(1),
  causeType: z.enum(["SUBJECTIVE", "OBJECTIVE"]),
  source: z.enum(["CUSTOMER_AUDIT", "INSPECTION_ROOM", "INPUT_QA"]),
  handleMethod: z.string().min(2),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session)) {
    if (!canGuestView(session, "RECYCLING")) {
      return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem Tổng hợp Tái chế." }, { status: 403 });
    }
  } else if (session.role === "CLAIMS_MANAGER" || session.role === "LAB_MANAGER" || session.role === "QA_LAB") {
    return NextResponse.json({ error: "Tài khoản này không thuộc phạm vi báo cáo tái chế." }, { status: 403 });
  }

  const url = new URL(req.url);
  const month = url.searchParams.get("month");
  const state = readStore();

  let items = [...state.recycleRecords];
  if (month && month !== "ALL") items = items.filter((r) => String(r.monthNo) === month);
  items.sort((a, b) => b.recordDate.localeCompare(a.recordDate));

  const totalInspected = items.reduce((s, r) => s + r.inspectedQty, 0);
  const totalRework = items.reduce((s, r) => s + r.reworkQty, 0);
  const blockRatePct = totalInspected > 0 ? Number(((totalRework / totalInspected) * 100).toFixed(2)) : 0;

  return NextResponse.json({
    items,
    summary: {
      totalInspected,
      totalRework,
      blockRatePct,
      targetPct: state.chainKpis.blockRateLastingTarget,
      subjectiveQty: items.filter((r) => r.causeType === "SUBJECTIVE").reduce((s, r) => s + r.reworkQty, 0),
      objectiveQty: items.filter((r) => r.causeType === "OBJECTIVE").reduce((s, r) => s + r.reworkQty, 0),
      customerAuditQty: items.filter((r) => r.source === "CUSTOMER_AUDIT").reduce((s, r) => s + r.reworkQty, 0),
      inspectionRoomQty: items.filter((r) => r.source === "INSPECTION_ROOM").reduce((s, r) => s + r.reworkQty, 0),
    },
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.taskScope !== "QA_THOA_SAMPLE")) {
    return NextResponse.json({ error: "Chỉ Trần Thị Kim Thoa (QA Mẫu/TP) hoặc Admin được ghi nhận lỗi tái chế." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu tái chế không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const d = parsed.data;
  const item: RecycleRecord = {
    id: `rc_${Date.now()}`,
    ...d,
    styleCode: d.styleCode.trim().toUpperCase(),
    poNumber: d.poNumber.trim().toUpperCase(),
    weekNo: isoWeek(d.recordDate),
    monthNo: Number(d.recordDate.slice(5, 7)),
    yearNo: Number(d.recordDate.slice(0, 4)),
    createdBy: actor.id,
    createdBySnap: actor,
    createdAt: new Date().toISOString(),
  };

  state.recycleRecords.unshift(item);
  appendAuditLog(state, {
    entityType: "RECYCLE",
    entityId: item.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { styleCode: item.styleCode, reworkQty: item.reworkQty, causeType: item.causeType },
    reason: "Ghi nhận báo cáo lỗi tái chế",
  });
  persistStore(state);
  return NextResponse.json({ item }, { status: 201 });
}
