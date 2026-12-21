import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, getSessionFromCookies } from "@/lib/auth";
import { appendAuditLog, persistStore, readStore } from "@/lib/server/store";

export async function POST(req: Request) {
  let isAutoTimeout = false;
  try {
    const body = (await req.json()) as { reason?: string };
    isAutoTimeout = body?.reason === "AUTO_LOGOUT_45M";
  } catch {
    // empty body ok
  }

  const session = await getSessionFromCookies();
  if (session) {
    const state = readStore();
    appendAuditLog(state, {
      entityType: "AUTH",
      entityId: session.userId,
      action: isAutoTimeout ? "AUTO_LOGOUT" : "LOGOUT",
      actorId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      reason: isAutoTimeout
        ? "Tự động đăng xuất sau 45 phút không có hoạt động"
        : "Người dùng chủ động đăng xuất hệ thống",
    });
    persistStore(state);
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
