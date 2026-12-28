import { NextResponse } from "next/server";
import { canGuestView, getSessionFromCookies, isGuestSession, toActorSnapshot } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) && !canGuestView(session, "DASHBOARD") && !canGuestView(session, "RFT_REALTIME")) {
    return NextResponse.json({ alerts: [], unresolvedCount: 0 });
  }
  const state = readStore();
  return NextResponse.json({
    alerts: state.smartAlerts.slice(0, 30),
    unresolvedCount: state.smartAlerts.filter((a) => !a.isResolved).length,
  });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (isGuestSession(session) || (session.role !== "ADMIN" && session.role !== "DIRECTOR")) return NextResponse.json({ error: "Không đủ quyền." }, { status: 403 });

  const { id } = (await req.json()) as { id: string };
  const state = readStore();
  const alert = state.smartAlerts.find((a) => a.id === id);
  if (!alert) return NextResponse.json({ error: "Không tìm thấy cảnh báo" }, { status: 404 });

  alert.isResolved = true;
  alert.resolvedBy = session.fullName;
  alert.resolvedAt = new Date().toISOString();

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "QC",
    entityId: alert.id,
    action: "RESOLVE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Xác nhận xử lý cảnh báo: ${alert.message}`,
  });
  persistStore(state);
  return NextResponse.json({ alert });
}
