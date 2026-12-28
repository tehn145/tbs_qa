import { NextResponse } from "next/server";
import { z } from "zod";
import { canReviewInputQa, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";

const RemindSchema = z.object({
  message: z.string().min(3, "Vui lòng nhập nội dung nhắc nhở (tối thiểu 3 ký tự)."),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || !canReviewInputQa(session) || session.role === "DIRECTOR") {
    return NextResponse.json({ error: "Chỉ Trần Hoài Bảo hoặc Admin được gửi nhắc nhở phiếu kiểm đầu vào." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = RemindSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Nội dung không hợp lệ." }, { status: 400 });
  }

  const state = readStore();
  const record = state.qcInspections.find((r) => r.id === id && !r.isDeleted);
  if (!record) return NextResponse.json({ error: "Không tìm thấy phiếu kiểm." }, { status: 404 });

  if (session.role === "CLAIMS_MANAGER" && !["u-diep", "u-hien", "u-oai", "u-thoa"].includes(record.createdBy)) {
    return NextResponse.json({ error: "Chỉ được nhắc nhở các phiếu của anh Oai, chị Điệp, chị Hiền và chị Thoa." }, { status: 403 });
  }

  const actor = toActorSnapshot(session);
  const nowIso = new Date().toISOString();
  const reminder = {
    id: `rem_${Date.now()}`,
    byName: actor.fullName,
    message: parsed.data.message.trim(),
    at: nowIso,
  };
  if (!Array.isArray(record.reminders)) record.reminders = [];
  record.reminders.push(reminder);

  state.smartAlerts.unshift({
    id: `al_${Date.now()}_rem`,
    alertType: "REMINDER",
    severity: "WARNING",
    workshopId: record.workshopId,
    lineId: record.lineId,
    message: `Nhắc nhở từ ${actor.fullName} cho ${record.createdBySnap.fullName} (Phiếu ${record.docNo}): ${reminder.message}`,
    isResolved: false,
    createdAt: nowIso,
  });

  appendAuditLog(state, {
    entityType: "REMINDER",
    entityId: record.id,
    action: "REMIND",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { docNo: record.docNo, targetUser: record.createdBySnap.fullName, message: reminder.message },
    reason: `Gửi nhắc nhở phiếu ${record.docNo} tới ${record.createdBySnap.fullName}`,
  });

  persistStore(state);
  return NextResponse.json({ record, reminder }, { status: 201 });
}
