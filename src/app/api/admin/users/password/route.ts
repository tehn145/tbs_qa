import { NextResponse } from "next/server";
import {
  decryptPasswordForAdmin,
  getSessionFromCookies,
  isAdmin,
  toActorSnapshot,
  verifyPassword,
} from "@/lib/auth";
import { appendAuditLog, getDefaultUserPassword, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  if (!isAdmin(session)) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên (Admin) mới có quyền xem mật khẩu tài khoản." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "Thiếu userId." }, { status: 400 });

  const state = readStore();
  const user = state.users.find((u) => u.id === userId);
  if (!user) return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });

  const currentDefault = getDefaultUserPassword(state);
  let plain: string | null = null;
  let isDefault = false;
  if (user.passwordEnc) {
    plain = decryptPasswordForAdmin(user.passwordEnc);
  }
  if (!plain && verifyPassword(currentDefault, user.passwordHash)) {
    plain = currentDefault;
    isDefault = true;
  } else if (plain === currentDefault) {
    isDefault = true;
  }

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "USER",
    entityId: user.id,
    action: "REVEAL_PASSWORD",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    reason: `Admin tra cứu mật khẩu của tài khoản ${user.email}`,
  });
  persistStore(state);
  await waitForCloudFlush();

  return NextResponse.json({
    userId: user.id,
    email: user.email,
    password: plain ?? "(Đã đổi bằng khóa secret khác — vui lòng bấm Reset mặc định)",
    isDefault,
    passwordChangedAt: user.passwordChangedAt ?? null,
  });
}
