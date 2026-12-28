import { NextResponse } from "next/server";
import { z } from "zod";
import {
  encryptPasswordForAdmin,
  getSessionFromCookies,
  hashPassword,
  isAdmin,
  isExecutive,
  toActorSnapshot,
  toSafeUser,
} from "@/lib/auth";
import {
  appendAuditLog,
  getDefaultUserPassword,
  persistStore,
  readStore,
  waitForCloudFlush,
} from "@/lib/server/store";
import { computeUserKpiStats } from "@/lib/server/kpi";
import { GUEST_VIEW_KEY_SET, type GuestViewKey, type TaskScope, type UserRole } from "@/types/qms";

function normalizeGuestViews(raw: unknown): GuestViewKey[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((k): k is GuestViewKey => typeof k === "string" && GUEST_VIEW_KEY_SET.has(k))));
}

const VALID_TASK_SCOPES: TaskScope[] = [
  "ADMIN_ALL",
  "DIRECTOR_VIEW",
  "LAB_MANAGER",
  "CLAIMS_AND_INPUT_REVIEW",
  "SOURCING_OAI_VIEWER",
  "QA_DIEP_STOCK",
  "QA_HIEN_CFM",
  "QA_OAI_MATERIAL",
  "QA_THOA_SAMPLE",
  "LAB_TAN_CUT",
  "LAB_HAI_MERRELL",
  "LAB_HANG_CAT_SAUCONY",
  "LAB_LONG_PROP65",
  "LAB_UYEN_31_SLIP",
  "LAB_HIEU_SKU",
  "LAB_HA_COMPOUND_34",
];

const VALID_TASK_SCOPE_SET = new Set<string>(VALID_TASK_SCOPES);

function parseTaskScope(raw?: string): TaskScope | undefined | null {
  if (!raw || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  if (!VALID_TASK_SCOPE_SET.has(trimmed)) return null;
  return trimmed as TaskScope;
}

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isExecutive(session)) return NextResponse.json({ error: "Không đủ quyền truy cập." }, { status: 403 });

  const state = readStore();
  const usersWithStats = state.users.map((u) => ({
    ...toSafeUser(u),
    stats: computeUserKpiStats(state, u),
  }));

  return NextResponse.json({
    users: usersWithStats,
    defaultPasswordInfo: {
      isCustom: Boolean(state.defaultPasswordEnc),
      updatedAt: state.defaultPasswordUpdatedAt ?? null,
    },
  });
}

const CreateUserSchema = z.object({
  employeeCode: z.string().optional().default(""),
  isGuest: z.boolean().optional().default(false),
  guestAllowedViews: z.array(z.string()).optional(),
  fullName: z.string().min(2, "Họ và tên phải tối thiểu 2 ký tự."),
  title: z.string().optional().default(""),
  email: z.string().email("Email đăng nhập không hợp lệ."),
  password: z.string().optional().default(""),
  role: z.enum(["ADMIN", "DIRECTOR", "LAB_MANAGER", "CLAIMS_MANAGER", "QA", "QA_LAB", "SOURCING_VIEWER"]),
  taskScope: z.string().optional().default(""),
  workshopIds: z.array(z.string()).default([]),
  canCfa: z.boolean().optional(),
  labAccess: z.boolean().optional(),
  isActive: z.boolean().optional().default(true),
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

  const d = parsed.data;
  const isGuest = Boolean(d.isGuest || d.role === "SOURCING_VIEWER" && !d.employeeCode.trim());
  const employeeCode = d.employeeCode.trim().toUpperCase();

  if (!isGuest && employeeCode.length < 2) {
    return NextResponse.json(
      { error: "Vui lòng nhập Mã nhân viên (tối thiểu 2 ký tự), hoặc bật tùy chọn Tài khoản khách (Guest)." },
      { status: 400 }
    );
  }

  const taskScope = parseTaskScope(d.taskScope);
  if (taskScope === null) {
    return NextResponse.json({ error: `Phạm vi công việc không hợp lệ: ${d.taskScope}` }, { status: 400 });
  }

  const rawPass = d.password.trim();
  if (rawPass.length > 0 && rawPass.length < 6) {
    return NextResponse.json(
      { error: "Mật khẩu phải từ 6 ký tự trở lên (hoặc để trống để dùng mật khẩu mặc định hiện tại)." },
      { status: 400 }
    );
  }

  const state = readStore();
  const normalizedEmail = d.email.trim().toLowerCase();
  if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return NextResponse.json({ error: "Email này đã tồn tại." }, { status: 409 });
  }
  if (employeeCode && state.users.some((u) => u.employeeCode && u.employeeCode.toUpperCase() === employeeCode)) {
    return NextResponse.json({ error: `Mã nhân viên ${employeeCode} đã được dùng cho tài khoản khác.` }, { status: 409 });
  }

  const defaultPass = getDefaultUserPassword(state);
  const initialPassword = rawPass || defaultPass;
  const nowIso = new Date().toISOString();
  const effectiveGuestViews: GuestViewKey[] | undefined = isGuest
    ? Array.isArray(d.guestAllowedViews)
      ? normalizeGuestViews(d.guestAllowedViews)
      : d.role === "SOURCING_VIEWER"
      ? ["OVERVIEW", "RECORDS_OAI"]
      : ["OVERVIEW"]
    : undefined;

  if (isGuest && effectiveGuestViews && effectiveGuestViews.length === 0) {
    return NextResponse.json(
      { error: "Tài khoản Khách (Guest) cần được chọn ít nhất 1 mục được phép xem." },
      { status: 400 }
    );
  }

  const newUser = {
    id: `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    employeeCode,
    fullName: d.fullName.trim(),
    title: d.title.trim(),
    email: normalizedEmail,
    passwordHash: hashPassword(initialPassword),
    passwordEnc: encryptPasswordForAdmin(initialPassword),
    passwordChangedAt: null,
    role: (isGuest ? "SOURCING_VIEWER" : d.role) as UserRole,
    taskScope,
    workshopIds: isGuest ? [] : Array.from(new Set(d.workshopIds.filter(Boolean))),
    canCfa: isGuest ? false : (d.canCfa ?? d.role === "ADMIN"),
    labAccess: isGuest ? false : (d.labAccess ?? (d.role === "QA_LAB" || d.role === "LAB_MANAGER" || d.role === "ADMIN")),
    isGuest,
    guestAllowedViews: effectiveGuestViews,
    permissionsCustomizedAt: nowIso,
    isActive: d.isActive ?? true,
    createdAt: nowIso,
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
    afterData: {
      email: newUser.email,
      employeeCode: newUser.employeeCode || "(Guest)",
      isGuest: newUser.isGuest,
      guestAllowedViews: newUser.guestAllowedViews,
      role: newUser.role,
      taskScope: newUser.taskScope,
      workshopIds: newUser.workshopIds,
      canCfa: newUser.canCfa,
      labAccess: newUser.labAccess,
    },
    reason: isGuest
      ? `Admin cấp phát tài khoản khách (Guest): ${newUser.fullName}`
      : `Admin cấp phát tài khoản nhân sự mới: ${newUser.fullName}`,
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ user: toSafeUser(newUser), usedDefaultPassword: !rawPass }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Chỉ Quản lý Hệ thống (Admin) được sửa/khóa tài khoản." }, { status: 403 });

  const body = (await req.json()) as {
    id?: string;
    action?: "RESET_PASSWORD" | "SET_DEFAULT_PASSWORD_ALL" | "SET_PASSWORD";
    newPassword?: string;
    includeSelf?: boolean;
    employeeCode?: string;
    isGuest?: boolean;
    guestAllowedViews?: string[];
    fullName?: string;
    email?: string;
    isActive?: boolean;
    role?: UserRole;
    taskScope?: string;
    title?: string;
    workshopIds?: string[];
    canCfa?: boolean;
    labAccess?: boolean;
  };

  if (body.action === "SET_PASSWORD") {
    return NextResponse.json(
      { error: "Đã bỏ chức năng đổi mật khẩu riêng từng người. Hãy dùng chức năng Mật khẩu mặc định hệ thống." },
      { status: 400 }
    );
  }

  const state = readStore();
  const actor = toActorSnapshot(session);

  if (body.action === "SET_DEFAULT_PASSWORD_ALL") {
    const nextPass = (body.newPassword || "").trim();
    if (nextPass.length < 6) {
      return NextResponse.json({ error: "Mật khẩu mặc định mới phải từ 6 ký tự trở lên." }, { status: 400 });
    }
    const includeSelf = Boolean(body.includeSelf);
    const nowIso = new Date().toISOString();
    state.defaultPasswordEnc = encryptPasswordForAdmin(nextPass);
    state.defaultPasswordUpdatedAt = nowIso;

    let updatedCount = 0;
    let skippedSelf = false;
    for (const u of state.users) {
      if (!includeSelf && u.id === session.userId) {
        skippedSelf = true;
        continue;
      }
      u.passwordHash = hashPassword(nextPass);
      u.passwordEnc = encryptPasswordForAdmin(nextPass);
      u.passwordChangedAt = null;
      updatedCount++;
    }

    appendAuditLog(state, {
      entityType: "USER",
      entityId: "all_users",
      action: "RESET_PASSWORD",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      afterData: { updatedCount, skippedSelf, includeSelf },
      reason: `Admin cập nhật mật khẩu mặc định mới và áp dụng cho ${updatedCount} tài khoản${skippedSelf ? " (giữ nguyên Admin đang đăng nhập)" : " (bao gồm cả Admin)"}`,
    });
    persistStore(state);
    await waitForCloudFlush();
    return NextResponse.json({
      ok: true,
      updatedCount,
      skippedSelf,
      defaultPasswordUpdatedAt: nowIso,
    });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Thiếu id tài khoản." }, { status: 400 });
  }
  const user = state.users.find((u) => u.id === body.id);
  if (!user) return NextResponse.json({ error: "Không tìm thấy tài khoản." }, { status: 404 });

  if (body.action === "RESET_PASSWORD") {
    const currentDefault = getDefaultUserPassword(state);
    user.passwordHash = hashPassword(currentDefault);
    user.passwordEnc = encryptPasswordForAdmin(currentDefault);
    user.passwordChangedAt = null;
    appendAuditLog(state, {
      entityType: "USER",
      entityId: user.id,
      action: "RESET_PASSWORD",
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      reason: `Admin đặt lại về mật khẩu mặc định hiện tại cho tài khoản ${user.email}`,
    });
    persistStore(state);
    await waitForCloudFlush();
    return NextResponse.json({ user: toSafeUser(user), resetTo: currentDefault });
  }

  // Safety guards for Admin role / active status / guest flag
  if (user.id === session.userId && body.isActive === false) {
    return NextResponse.json({ error: "Không thể tự khóa tài khoản Admin đang đăng nhập." }, { status: 400 });
  }
  if (user.id === session.userId && body.isGuest === true) {
    return NextResponse.json({ error: "Không thể tự chuyển tài khoản Admin đang đăng nhập thành Khách (Guest)." }, { status: 400 });
  }
  if (user.role === "ADMIN" && (body.role && body.role !== "ADMIN" || body.isGuest === true || body.isActive === false)) {
    const otherActiveAdmins = state.users.filter((u) => u.id !== user.id && u.role === "ADMIN" && u.isActive && !u.isGuest).length;
    if (otherActiveAdmins === 0) {
      return NextResponse.json({ error: "Không thể hạ quyền, khóa hoặc chuyển thành Guest đối với Admin hoạt động cuối cùng." }, { status: 400 });
    }
  }

  const nextTaskScope = body.taskScope !== undefined ? parseTaskScope(body.taskScope) : user.taskScope;
  if (nextTaskScope === null) {
    return NextResponse.json({ error: `Phạm vi công việc không hợp lệ: ${body.taskScope}` }, { status: 400 });
  }

  const nextEmail = body.email !== undefined ? body.email.trim().toLowerCase() : user.email;
  if (body.email !== undefined) {
    const emailValid = z.string().email().safeParse(nextEmail).success;
    if (!emailValid) return NextResponse.json({ error: "Email không hợp lệ." }, { status: 400 });
    if (state.users.some((u) => u.id !== user.id && u.email.toLowerCase() === nextEmail)) {
      return NextResponse.json({ error: "Email này đã thuộc tài khoản khác." }, { status: 409 });
    }
  }

  const nextIsGuest = body.isGuest !== undefined ? Boolean(body.isGuest) : Boolean(user.isGuest);
  const nextEmployeeCode = body.employeeCode !== undefined ? body.employeeCode.trim().toUpperCase() : user.employeeCode;
  if (!nextIsGuest && body.employeeCode !== undefined && nextEmployeeCode.length < 2) {
    return NextResponse.json(
      { error: "Tài khoản không phải Guest cần Mã nhân viên tối thiểu 2 ký tự." },
      { status: 400 }
    );
  }
  if (
    nextEmployeeCode &&
    body.employeeCode !== undefined &&
    state.users.some((u) => u.id !== user.id && u.employeeCode && u.employeeCode.toUpperCase() === nextEmployeeCode)
  ) {
    return NextResponse.json({ error: `Mã nhân viên ${nextEmployeeCode} đã được dùng cho tài khoản khác.` }, { status: 409 });
  }

  if (body.isGuest === false && (body.role || user.role) === "SOURCING_VIEWER") {
    return NextResponse.json(
      { error: "Vai trò Đội Sourcing luôn là tài khoản Khách (chỉ xem). Hãy đổi vai trò sang QA / LAB nếu muốn tắt chế độ Guest." },
      { status: 400 }
    );
  }

  const before = {
    fullName: user.fullName,
    employeeCode: user.employeeCode,
    isGuest: Boolean(user.isGuest),
    guestAllowedViews: user.guestAllowedViews,
    email: user.email,
    title: user.title,
    isActive: user.isActive,
    role: user.role,
    taskScope: user.taskScope,
    workshopIds: user.workshopIds,
    canCfa: user.canCfa,
    labAccess: user.labAccess,
  };

  if (nextIsGuest && body.guestAllowedViews !== undefined) {
    const cleanedViews = normalizeGuestViews(body.guestAllowedViews);
    if (cleanedViews.length === 0) {
      return NextResponse.json(
        { error: "Tài khoản Khách (Guest) cần được chọn ít nhất 1 mục được phép xem." },
        { status: 400 }
      );
    }
    user.guestAllowedViews = cleanedViews;
  } else if (nextIsGuest && !Array.isArray(user.guestAllowedViews)) {
    user.guestAllowedViews = user.role === "SOURCING_VIEWER" ? ["OVERVIEW", "RECORDS_OAI"] : ["OVERVIEW"];
  } else if (body.isGuest === false) {
    user.guestAllowedViews = undefined;
  }

  if (body.fullName !== undefined) {
    const fn = body.fullName.trim();
    if (fn.length < 2) return NextResponse.json({ error: "Họ và tên phải tối thiểu 2 ký tự." }, { status: 400 });
    user.fullName = fn;
  }
  if (body.isGuest !== undefined) user.isGuest = nextIsGuest;
  if (body.employeeCode !== undefined) user.employeeCode = nextEmployeeCode;
  if (body.email !== undefined) user.email = nextEmail;
  if (typeof body.isActive === "boolean") user.isActive = body.isActive;
  if (body.title !== undefined) user.title = body.title.trim();
  if (nextIsGuest) {
    user.role = "SOURCING_VIEWER";
    user.taskScope = "SOURCING_OAI_VIEWER";
    user.canCfa = false;
    user.labAccess = false;
    user.workshopIds = [];
  } else {
    if (body.role) user.role = body.role;
    if (body.taskScope !== undefined) user.taskScope = nextTaskScope;
    if (Array.isArray(body.workshopIds)) user.workshopIds = Array.from(new Set(body.workshopIds.filter(Boolean)));
    if (typeof body.canCfa === "boolean") user.canCfa = body.canCfa;
    if (typeof body.labAccess === "boolean") user.labAccess = body.labAccess;
  }
  user.permissionsCustomizedAt = new Date().toISOString();

  appendAuditLog(state, {
    entityType: "USER",
    entityId: user.id,
    action: "UPDATE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: before,
    afterData: {
      fullName: user.fullName,
      employeeCode: user.employeeCode,
      isGuest: Boolean(user.isGuest),
      guestAllowedViews: user.guestAllowedViews,
      email: user.email,
      title: user.title,
      isActive: user.isActive,
      role: user.role,
      taskScope: user.taskScope,
      workshopIds: user.workshopIds,
      canCfa: user.canCfa,
      labAccess: user.labAccess,
    },
    reason: `Admin cập nhật phân quyền / thông tin tài khoản ${user.fullName}`,
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ user: toSafeUser(user) });
}

export async function DELETE(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!isAdmin(session)) return NextResponse.json({ error: "Chỉ Quản lý Hệ thống (Admin) được xóa tài khoản." }, { status: 403 });

  const url = new URL(req.url);
  let targetId = url.searchParams.get("id") || "";
  if (!targetId) {
    try {
      const body = (await req.json()) as { id?: string };
      targetId = body.id || "";
    } catch {
      // ignore empty body
    }
  }
  if (!targetId) {
    return NextResponse.json({ error: "Thiếu id tài khoản cần xóa." }, { status: 400 });
  }
  if (targetId === session.userId) {
    return NextResponse.json({ error: "Không thể tự xóa tài khoản Admin đang đăng nhập." }, { status: 400 });
  }

  const state = readStore();
  const idx = state.users.findIndex((u) => u.id === targetId);
  if (idx === -1) {
    return NextResponse.json({ error: "Không tìm thấy tài khoản cần xóa." }, { status: 404 });
  }
  const target = state.users[idx];
  if (target.role === "ADMIN" && target.isActive) {
    const otherActiveAdmins = state.users.filter((u) => u.id !== target.id && u.role === "ADMIN" && u.isActive).length;
    if (otherActiveAdmins === 0) {
      return NextResponse.json({ error: "Không thể xóa Admin hoạt động cuối cùng của hệ thống." }, { status: 400 });
    }
  }

  state.users.splice(idx, 1);
  state.deletedUserIds = Array.from(new Set([...(state.deletedUserIds || []), target.id]));

  const actor = toActorSnapshot(session);
  appendAuditLog(state, {
    entityType: "USER",
    entityId: target.id,
    action: "DELETE",
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    beforeData: {
      fullName: target.fullName,
      employeeCode: target.employeeCode || "(Guest)",
      isGuest: Boolean(target.isGuest),
      email: target.email,
      role: target.role,
      taskScope: target.taskScope,
    },
    reason: `Admin xóa tài khoản ${target.fullName} (${target.email})`,
  });
  persistStore(state);
  await waitForCloudFlush();
  return NextResponse.json({ ok: true, deletedId: target.id });
}
