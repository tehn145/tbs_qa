import { NextResponse } from "next/server";
import { z } from "zod";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore, recordEditDiff } from "@/lib/server/store";
import type { StyleCriticalPoint } from "@/types/qms";

const CreateSchema = z.object({
  styleCode: z.string().min(1),
  stageId: z.string().min(1),
  sampleRound: z.enum(["PROTO", "SMS", "FIT", "CONFIRM", "PP", "OTHER"]).default("SMS"),
  title: z.string().min(3),
  description: z.string().min(3),
  checkMethod: z.string().default(""),
  okPhotoUrl: z.string().nullable().optional(),
  ngPhotoUrl: z.string().nullable().optional(),
});

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) && !canGuestView(session, "CRITICAL_POINTS")) {
    return NextResponse.json({ error: "Tài khoản Khách chưa được cấp quyền xem Trọng điểm mã giày." }, { status: 403 });
  }

  const url = new URL(req.url);
  const styleCode = url.searchParams.get("styleCode")?.trim().toLowerCase();
  const exact = url.searchParams.get("exact") === "true";

  const state = readStore();
  let items = state.criticalPoints.filter((c) => c.isActive);
  if (styleCode) {
    items = items.filter((c) =>
      exact ? c.styleCode.toLowerCase() === styleCode : c.styleCode.toLowerCase().includes(styleCode)
    );
  }
  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "QA")) {
    return NextResponse.json({ error: "Chỉ nhân viên QA hoặc Admin được thêm trọng điểm mã giày (PGĐ QLCL / Khách ở chế độ xem)." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();
  const item: StyleCriticalPoint = {
    id: `cp_${Date.now()}`,
    styleCode: parsed.data.styleCode.trim().toUpperCase(),
    stageId: parsed.data.stageId,
    sampleRound: parsed.data.sampleRound,
    title: parsed.data.title.trim(),
    description: parsed.data.description.trim(),
    checkMethod: parsed.data.checkMethod.trim(),
    okPhotoUrl: parsed.data.okPhotoUrl || null,
    ngPhotoUrl: parsed.data.ngPhotoUrl || null,
    isActive: true,
    createdBy: actor.id,
    createdBySnap: actor,
    createdAt: nowIso,
    updatedBy: actor.id,
    updatedAt: nowIso,
    editHistory: [],
  };

  state.criticalPoints.unshift(item);
  appendAuditLog(state, {
    entityType: "CRITICAL",
    entityId: item.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { styleCode: item.styleCode, title: item.title },
    reason: "Thêm điểm trọng yếu mã giày",
  });
  persistStore(state);
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "QA")) {
    return NextResponse.json({ error: "Chỉ nhân viên QA hoặc Admin được cập nhật trọng điểm mã giày." }, { status: 403 });
  }

  const body = (await req.json()) as { id: string; title?: string; description?: string; checkMethod?: string; reason?: string; isActive?: boolean };
  const state = readStore();
  const item = state.criticalPoints.find((c) => c.id === body.id);
  if (!item) return NextResponse.json({ error: "Không tìm thấy trọng điểm" }, { status: 404 });

  const actor = toActorSnapshot(session);
  const before = { title: item.title, description: item.description, checkMethod: item.checkMethod, isActive: item.isActive };
  if (body.title) item.title = body.title.trim();
  if (body.description) item.description = body.description.trim();
  if (body.checkMethod !== undefined) item.checkMethod = body.checkMethod.trim();
  if (body.isActive !== undefined) item.isActive = body.isActive;
  item.updatedBy = actor.id;
  item.updatedAt = new Date().toISOString();
  item.editHistory.push(recordEditDiff(before, { title: item.title, description: item.description, checkMethod: item.checkMethod, isActive: item.isActive }, actor, body.reason || "Cập nhật trọng điểm"));

  appendAuditLog(state, {
    entityType: "CRITICAL",
    entityId: item.id,
    action: body.isActive === false ? "SOFT_DELETE" : "UPDATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: before,
    afterData: { title: item.title, isActive: item.isActive },
    reason: body.reason || "Cập nhật trọng điểm mã giày",
  });
  persistStore(state);
  return NextResponse.json({ item });
}
