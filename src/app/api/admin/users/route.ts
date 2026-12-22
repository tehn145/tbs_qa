import { NextResponse } from "next/server";
import { z } from "zod";
import {
  DEFAULT_USER_PASSWORD,
  encryptPasswordForAdmin,
  getSessionFromCookies,
  hashPassword,
  isAdmin,
  isExecutive,
  toActorSnapshot,
  toSafeUser,
} from "@/lib/auth";
import { appendAuditLog, persistStore, readStore, waitForCloudFlush } from "@/lib/server/store";
import { computeUserKpiStats } from "@/lib/server/kpi";
import type { UserRole } from "@/types/qms";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isExecutive(session)) return NextResponse.json({ error: "Không đủ quyền truy cập." }, { status: 403 });

  const state = readStore();
  const usersWithStats = state.users.map((u) => ({
    ...toSafeUser(u),
    stats: computeUserKpiStats(state, u),
  }));

  return NextResponse.json({ users: usersWithStats });
}

const CreateUserSchema = z.object({
  employeeCode: z.string().min(2),
  fullName: z.string().min(2),
  title: z.string().optional(),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(["ADMIN", "DIRECTOR", "LAB_MANAGER", "CLAIMS_MANAGER", "QA", "QA_LAB"]),
  workshopIds: z.array(z.string()).default([]),
  canCfa: z.boolean().optional(),
  labAccess: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Chỉ Quản lý Hệ thống (Admin) được tạo tài khoản." }, { status: 403 });

  const body = await req.json();
  const parsed = CreateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Thông tin tài khoản không hợp lệ" }, { status: 400 });
  }

  const state = readStore();
  if (state.users.some((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase())) {
    return NextResponse.json({ error: "Email này đã tồn tại." }, { status: 409 });
  }

  const newUser = {
    id: `u_${Date.now()}`,
    employeeCode: parsed.data.employeeCode.trim().toUpperCase(),
    fullName: parsed.data.fullName.trim(),
    title: parsed.data.title?.trim() || "",
    email: parsed.data.email.trim().toLowerCase(),
    passwordHash: hashPassword(parsed.data.password),
    passwordEnc: encryptPasswordForAdmin(parsed.data.password),
    passwordChangedAt: null,
    role: parsed.data.role as UserRole,
    workshopIds: parsed.data.workshopIds,
    canCfa: parsed.data.canCfa ?? parsed.data.role === "ADMIN",
    labAccess: parsed.data.labAccess ?? parsed.data.role === "QA_LAB",
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  state.users.push(newUser);
  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "USER",
    entityId: newUser.id,
    action: "CREATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    afterData: { email: newUser.email, role: newUser.role },
    reason: "Admin cấp phát tài khoản nhân sự mới",
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ user: toSafeUser(newUser) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Chỉ Quản lý Hệ thống (Admin) được sửa/khóa tài khoản." }, { status: 403 });

  const body = (await req.json()) as {
    id: string;
    action?: "RESET_PASSWORD";
    isActive?: boolean;
    role?: UserRole;
    workshopIds?: string[];
    canCfa?: boolean;
  };
  const state = readStore();
  const user = state.users.find((u) => u.id === body.id);
  if (!user) return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });

  const actor = toActorSnapshot(session);

  if (body.action === "RESET_PASSWORD") {
    user.passwordHash = hashPassword(DEFAULT_USER_PASSWORD);
    user.passwordEnc = encryptPasswordForAdmin(DEFAULT_USER_PASSWORD);
    user.passwordChangedAt = null;
    appendAuditLog(state, {
      entityType: "USER",
      entityId: user.id,
      action: "RESET_PASSWORD",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      reason: `Admin đặt lại mật khẩu gốc (${DEFAULT_USER_PASSWORD}) cho tài khoản ${user.email}`,
    });
    persistStore(state);
    await waitForCloudFlush();
    return NextResponse.json({ user: toSafeUser(user), resetTo: DEFAULT_USER_PASSWORD });
  }

  const before = { isActive: user.isActive, role: user.role, workshopIds: user.workshopIds, canCfa: user.canCfa };
  if (typeof body.isActive === "boolean") user.isActive = body.isActive;
  if (body.role) user.role = body.role;
  if (Array.isArray(body.workshopIds)) user.workshopIds = body.workshopIds;
  if (typeof body.canCfa === "boolean") user.canCfa = body.canCfa;

  appendAuditLog(state, {
    entityType: "USER",
    entityId: user.id,
    action: "UPDATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: before,
    afterData: { isActive: user.isActive, role: user.role, workshopIds: user.workshopIds, canCfa: user.canCfa },
    reason: "Admin cập nhật phân quyền / trạng thái tài khoản",
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ user: toSafeUser(user) });
}
