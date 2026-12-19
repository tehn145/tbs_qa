import { NextResponse } from "next/server";
import { getSessionFromCookies, isAdmin } from "@/lib/auth";
import { readStore } from "@/lib/server/store";

/**
 * System-wide Audit Log — Strictly ADMIN only.
 * ADMIN (Ngô Kim Thành) can view logs of EVERY user including PGĐ QLCL (DIRECTOR).
 */
export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) {
    return NextResponse.json({ error: "Chỉ Quản lý Hệ thống (Admin) mới được xem Audit Log toàn hệ thống." }, { status: 403 });
  }

  const url = new URL(req.url);
  const entityType = url.searchParams.get("entityType");
  const actorId = url.searchParams.get("actorId");

  const state = readStore();
  let logs = [...state.auditLogs];
  if (entityType && entityType !== "ALL") logs = logs.filter((l) => l.entityType === entityType);
  if (actorId && actorId !== "ALL") logs = logs.filter((l) => l.actorId === actorId);

  return NextResponse.json({ logs: logs.slice(0, 200) });
}
