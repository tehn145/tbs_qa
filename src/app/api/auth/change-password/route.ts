import { NextResponse } from "next/server";
import { z } from "zod";
import {
  encryptPasswordForAdmin,
  getSessionFromCookies,
  hashPassword,
  toActorSnapshot,
  verifyPassword,
} from "@/lib/auth";
import { appendAuditLog, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
  newPassword: z.string().min(6, "Mật khẩu mới phải có tối thiểu 6 ký tự."),
  confirmPassword: z.string().min(6, "Vui lòng xác nhận mật khẩu mới."),
});

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });

  const body = await req.json();
  const parsed = ChangePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  if (parsed.data.newPassword !== parsed.data.confirmPassword) {
    return NextResponse.json({ error: "Mật khẩu xác nhận không khớp." }, { status: 400 });
  }
  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return NextResponse.json({ error: "Mật khẩu mới phải khác mật khẩu hiện tại." }, { status: 400 });
  }

  const state = readStore();
  const user = state.users.find((u) => u.id === session.userId);
  if (!user) return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });

  if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
    return NextResponse.json({ error: "Mật khẩu hiện tại không đúng." }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  user.passwordHash = hashPassword(parsed.data.newPassword);
  user.passwordEnc = encryptPasswordForAdmin(parsed.data.newPassword);
  user.passwordChangedAt = nowIso;

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "USER",
    entityId: user.id,
    action: "CHANGE_PASSWORD",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Người dùng ${user.fullName} tự đổi mật khẩu cá nhân`,
  });

  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ ok: true, passwordChangedAt: nowIso });
}
