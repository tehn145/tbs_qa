import { NextResponse } from "next/server";
import { z } from "zod";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, nextDocNo, persistStore, readStore } from "@/lib/server/store";
import type { CapItem, CapStatus } from "@/types/qms";

function isoWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const CreateCapSchema = z.object({
  workshopId: z.string().min(1),
  lineName: z.string().min(1),
  styleCode: z.string().min(1),
  issueTitle: z.string().min(3),
  analysis: z.string().min(3),
  improvement: z.string().min(3),
  beforePhotoUrl: z.string().nullable().optional(),
  afterPhotoUrl: z.string().nullable().optional(),
  targetDate: z.string().min(8),
  personInCharge: z.string().min(2),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session)) {
    if (!canGuestView(session, "CAP")) {
      return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem Quản lý CAP." }, { status: 403 });
    }
  } else if (session.role === "CLAIMS_MANAGER" || session.role === "LAB_MANAGER" || session.role === "QA_LAB") {
    return NextResponse.json({ error: "Tài khoản này không thuộc phạm vi theo dõi CAP sản xuất/QA." }, { status: 403 });
  }

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const workshopId = url.searchParams.get("workshopId");

  const state = readStore();
  let items = [...state.capItems];
  if (status && status !== "ALL") items = items.filter((c) => c.status === status);
  if (workshopId && workshopId !== "ALL") items = items.filter((c) => c.workshopId === workshopId);
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    items,
    summary: {
      total: state.capItems.length,
      open: state.capItems.filter((c) => c.status === "OPEN").length,
      inProgress: state.capItems.filter((c) => c.status === "IN_PROGRESS").length,
      verified: state.capItems.filter((c) => c.status === "VERIFIED").length,
      closed: state.capItems.filter((c) => c.status === "CLOSED").length,
    },
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "QA")) {
    return NextResponse.json({ error: "Chỉ nhân viên QA hoặc Admin được tạo hồ sơ CAP (PGĐ QLCL / Khách ở chế độ xem)." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateCapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu CAP không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  const today = new Date().toISOString().slice(0, 10);
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();

  const item: CapItem = {
    id: `cap_${Date.now()}`,
    capNo: nextDocNo("CAP", today, state.capItems),
    weekNo: isoWeek(today),
    monthNo: Number(today.slice(5, 7)),
    yearNo: Number(today.slice(0, 4)),
    workshopId: parsed.data.workshopId,
    lineName: parsed.data.lineName.trim(),
    styleCode: parsed.data.styleCode.trim().toUpperCase(),
    issueTitle: parsed.data.issueTitle.trim(),
    analysis: parsed.data.analysis.trim(),
    improvement: parsed.data.improvement.trim(),
    beforePhotoUrl: parsed.data.beforePhotoUrl || null,
    afterPhotoUrl: parsed.data.afterPhotoUrl || null,
    targetDate: parsed.data.targetDate,
    personInCharge: parsed.data.personInCharge.trim(),
    inspectorName: actor.fullName,
    status: "OPEN",
    createdBy: actor.id,
    createdBySnap: actor,
    createdAt: nowIso,
    updatedAt: nowIso,
    editHistory: [],
  };

  state.capItems.unshift(item);
  appendAuditLog(state, {
    entityType: "CAP",
    entityId: item.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { capNo: item.capNo, styleCode: item.styleCode, issueTitle: item.issueTitle },
    reason: "Tạo báo cáo hành động khắc phục CAP",
  });
  persistStore(state);
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "QA")) {
    return NextResponse.json({ error: "Chỉ nhân viên QA hoặc Admin được cập nhật trạng thái CAP." }, { status: 403 });
  }

  const body = (await req.json()) as { id: string; status: CapStatus; afterPhotoUrl?: string };
  const state = readStore();
  const item = state.capItems.find((c) => c.id === body.id);
  if (!item) return NextResponse.json({ error: "Không tìm thấy hồ sơ CAP" }, { status: 404 });

  const prevStatus = item.status;
  item.status = body.status;
  if (body.afterPhotoUrl) item.afterPhotoUrl = body.afterPhotoUrl;
  item.updatedAt = new Date().toISOString();

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "CAP",
    entityId: item.id,
    action: "UPDATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: { status: prevStatus },
    afterData: { status: item.status },
    reason: `Cập nhật trạng thái CAP ${item.capNo}`,
  });
  persistStore(state);
  return NextResponse.json({ item });
}
