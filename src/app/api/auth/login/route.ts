import { NextResponse } from "next/server";
import { z } from "zod";
import { SESSION_COOKIE_NAME, defaultHomePath, signSessionToken, toSafeUser, verifyPassword } from "@/lib/auth";
import { appendAuditLog, ensureCloudStoreLoaded, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";

const LoginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" }, { status: 400 });
    }

    await ensureCloudStoreLoaded(true);
    const state = readStore();
    const email = parsed.data.email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === email);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: "Email hoặc mật khẩu không đúng." }, { status: 401 });
    }
    if (!user.isActive) {
      return NextResponse.json({ error: "Tài khoản đã bị khóa. Liên hệ Admin để mở lại." }, { status: 403 });
    }

    user.lastLoginAt = new Date().toISOString();
    appendAuditLog(state, {
      entityType: "AUTH",
      entityId: user.id,
      action: "LOGIN",
      actorId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      reason: `Đăng nhập hệ thống (${user.title || user.role})`,
    });
    persistStore(state);
    await waitForCloudFlush();

    const token = signSessionToken({
      userId: user.id,
      employeeCode: user.employeeCode,
      fullName: user.fullName,
      title: user.title,
      email: user.email,
      role: user.role,
      taskScope: user.taskScope,
      workshopIds: user.workshopIds,
      canCfa: user.canCfa,
      labAccess: user.labAccess,
      isGuest: user.isGuest,
      guestAllowedViews: user.guestAllowedViews,
      avatarUrl: user.avatarUrl,
    });

    const forwardedProto = req.headers.get("x-forwarded-proto");
    const isHttps = forwardedProto ? forwardedProto.split(",")[0].trim() === "https" : req.url.startsWith("https://");

    const res = NextResponse.json({
      user: toSafeUser(user),
      redirectTo: defaultHomePath({ role: user.role, isGuest: user.isGuest, guestAllowedViews: user.guestAllowedViews }),
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 45, // 45 minutes idle/session window
    });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Lỗi máy chủ khi đăng nhập." }, { status: 500 });
  }
}
