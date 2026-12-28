"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Download, Edit3, Eye, EyeOff, History, KeyRound, Plus, RotateCcw, Settings, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { formatDateTimeVi, formatPct } from "@/lib/format";
import type { AuditLogEntry, GuestViewKey, MasterDataBundle, SafeUser, TaskScope, UserRole } from "@/types/qms";
import { GUEST_VIEW_OPTIONS, ROLE_LABELS, TASK_SCOPE_LABELS } from "@/types/qms";
import { GUEST_PRESETS, getEffectiveGuestViews, isGuestAccount } from "@/lib/guest-access";

function getRolePreset(role: UserRole): {
  taskScope: string;
  workshopIds: string[];
  canCfa: boolean;
  labAccess: boolean;
  isGuest?: boolean;
} {
  switch (role) {
    case "ADMIN":
      return { taskScope: "ADMIN_ALL", workshopIds: [], canCfa: true, labAccess: true };
    case "DIRECTOR":
      return { taskScope: "DIRECTOR_VIEW", workshopIds: [], canCfa: true, labAccess: true };
    case "LAB_MANAGER":
      return { taskScope: "LAB_MANAGER", workshopIds: [], canCfa: false, labAccess: true };
    case "CLAIMS_MANAGER":
      return { taskScope: "CLAIMS_AND_INPUT_REVIEW", workshopIds: ["ws-input", "ws-cut", "ws-print"], canCfa: false, labAccess: false };
    case "SOURCING_VIEWER":
      return { taskScope: "SOURCING_OAI_VIEWER", workshopIds: ["ws-input"], canCfa: false, labAccess: false, isGuest: true };
    case "QA_LAB":
      return { taskScope: "LAB_UYEN_31_SLIP", workshopIds: [], canCfa: false, labAccess: true };
    case "QA":
    default:
      return { taskScope: "QA_OAI_MATERIAL", workshopIds: ["ws-input"], canCfa: false, labAccess: false };
  }
}

function TaskScopeOptions() {
  return (
    <>
      <option value="">-- Mặc định theo vai trò --</option>
      <optgroup label="Quản trị & Điều hành">
        <option value="ADMIN_ALL">Admin — Toàn quyền hệ thống &amp; Audit Log</option>
        <option value="DIRECTOR_VIEW">PGĐ QLCL — Toàn quyền xem điều hành (Read-only)</option>
      </optgroup>
      <optgroup label="Bộ phận QA & Khách">
        <option value="QA_OAI_MATERIAL">QA Vật tư đầu vào (Oai): Da / PU / Mesh</option>
        <option value="QA_DIEP_STOCK">QA Chi tiết (Điệp): Chặt / In / Ép / Thêu</option>
        <option value="QA_HIEN_CFM">QA Giày CFM (Hiền): Conform E01–E09</option>
        <option value="QA_THOA_SAMPLE">QA Mẫu (Thoa): May / Đế / Gò / Thành phẩm</option>
        <option value="CLAIMS_AND_INPUT_REVIEW">Claims &amp; Giám sát / Nhắc nhở QA</option>
        <option value="SOURCING_OAI_VIEWER">Khách Sourcing (Chỉ xem phiếu Anh Oai)</option>
      </optgroup>
      <optgroup label="Phòng LAB (3.1 & 3.2)">
        <option value="LAB_MANAGER">Trưởng phòng LAB (Full sửa / lùi bước / xóa)</option>
        <option value="LAB_HAI_MERRELL">LAB Bước 1 — Merrell</option>
        <option value="LAB_HANG_CAT_SAUCONY">LAB Bước 1 — CAT / Merrell</option>
        <option value="LAB_HIEU_SKU">LAB Bước 2 — Tiến hành test</option>
        <option value="LAB_UYEN_31_SLIP">LAB Bước 3 — 3.1 &amp; Slip</option>
        <option value="LAB_HA_COMPOUND_34">LAB Bước 3 — Compounds 3.1 / Đế 3.4 / In Ép</option>
        <option value="LAB_LONG_PROP65">LAB Bước 3 — 3.2 &amp; Prop 65 / RSL</option>
        <option value="LAB_TAN_CUT">Cắt liệu (Tân — ngoài luồng 3 bước)</option>
      </optgroup>
    </>
  );
}

function GuestViewsPicker({
  value,
  onChange,
}: {
  value: GuestViewKey[];
  onChange: (next: GuestViewKey[]) => void;
}) {
  const groups = Array.from(new Set(GUEST_VIEW_OPTIONS.map((o) => o.group)));
  const toggle = (key: GuestViewKey) => {
    onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  };
  return (
    <div className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-extrabold text-blue-900">
            Chọn các mục Khách được phép XEM (Chỉ xem — Read-only)
          </div>
          <div className="text-[10px] text-blue-800/80">
            Đã chọn <strong>{value.length}</strong> / {GUEST_VIEW_OPTIONS.length} mục. Mẹo: bấm <b>&quot;Xem toàn bộ (Read-only)&quot;</b> rồi bỏ tích mục muốn ẩn (VD: bỏ tích <b>Claim khách hàng</b>).
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {GUEST_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange([...p.views])}
              className="rounded-lg border border-blue-200 bg-white px-2 py-1 text-[10px] font-bold text-blue-800 hover:bg-blue-100"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-100"
          >
            Bỏ chọn
          </button>
        </div>
      </div>

      <div className="grid gap-2.5 md:grid-cols-2">
        {groups.map((grp) => {
          const groupOpts = GUEST_VIEW_OPTIONS.filter((o) => o.group === grp);
          const allSelected = groupOpts.every((o) => value.includes(o.key));
          const toggleGroup = () => {
            const keys = groupOpts.map((o) => o.key);
            if (allSelected) {
              onChange(value.filter((k) => !keys.includes(k)));
            } else {
              onChange(Array.from(new Set([...value, ...keys])));
            }
          };
          return (
          <div key={grp} className="rounded-xl border border-blue-100 bg-white p-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="text-[10px] font-extrabold tracking-wide text-slate-500 uppercase">{grp}</div>
              <button
                type="button"
                onClick={toggleGroup}
                className="text-[10px] font-bold text-blue-700 hover:underline"
              >
                {allSelected ? "Bỏ nhóm" : "Chọn cả nhóm"}
              </button>
            </div>
            <div className="space-y-1.5">
              {groupOpts.map((opt) => {
                const checked = value.includes(opt.key);
                return (
                  <label
                    key={opt.key}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2 py-1.5 transition ${
                      checked
                        ? "border-[#008744]/40 bg-[#ecfdf5]/70"
                        : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(opt.key)}
                      className="mt-0.5 shrink-0 accent-[#008744]"
                    />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#0f172a]">{opt.label}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${
                            checked ? "bg-emerald-100 text-[#065f46]" : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {checked ? "Được xem" : "Ẩn"}
                        </span>
                      </span>
                      <span className="block text-[10px] text-slate-500">{opt.desc}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

interface UserWithStats extends SafeUser {
  stats: {
    qcTickets: number;
    cfaTickets: number;
    recycleTickets?: number;
    labReports: number;
    capReports: number;
    claimsCount?: number;
    remindersSent?: number;
    totalChecked: number;
    totalDefects: number;
    avgRftPct: number | null;
    totalEdits: number;
    suspiciousEdits: number;
    todayCount?: number;
    kpiSummary?: string;
  };
}

export default function AdminPage() {
  const [me, setMe] = useState<SafeUser | null>(null);
  const [tab, setTab] = useState<"USERS" | "AUDIT" | "MASTER">("USERS");
  const [users, setUsers] = useState<UserWithStats[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [master, setMaster] = useState<MasterDataBundle | null>(null);
  const [actorFilter, setActorFilter] = useState("ALL");

  // Admin Backup / Restore / Google Drive 5 TB
  const [bkBusy, setBkBusy] = useState(false);
  const [bkMsg, setBkMsg] = useState<{ ok: boolean; text: string; url?: string } | null>(null);

  const backupToGDrive = async () => {
    setBkBusy(true);
    setBkMsg(null);
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "gdrive_backup" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBkMsg({ ok: false, text: json.error || "Chưa thể sao lưu lên Google Drive." });
        return;
      }
      setBkMsg({
        ok: true,
        text: `Đã sao lưu lên Google Drive: ${json.fileName} (${json.counts?.qc || 0} QA · ${json.counts?.lab || 0} LAB · ${json.counts?.claims || 0} Claims)`,
        url: json.url,
      });
    } catch {
      setBkMsg({ ok: false, text: "Lỗi kết nối khi sao lưu lên Google Drive." });
    } finally {
      setBkBusy(false);
    }
  };

  const offloadPhotosToGDrive = async () => {
    setBkBusy(true);
    setBkMsg(null);
    try {
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "offload_photos" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBkMsg({ ok: false, text: json.error || "Chưa thể chuyển ảnh cũ sang Google Drive." });
        return;
      }
      if (json.moved === 0 && json.failed === 0) {
        setBkMsg({
          ok: true,
          text: `Supabase đã tối ưu rồi (0 ảnh base64 cần chuyển · DB hiện tại: ${json.afterKB} KB).`,
        });
      } else {
        setBkMsg({
          ok: true,
          text: `Đã chuyển ${json.moved} ảnh sang Google Drive 5 TB (giảm DB Supabase từ ${json.beforeKB} KB → ${json.afterKB} KB${json.failed ? ` · lỗi ${json.failed} ảnh` : ""})!`,
        });
      }
    } catch {
      setBkMsg({ ok: false, text: "Lỗi kết nối khi chuyển ảnh sang Google Drive." });
    } finally {
      setBkBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!window.confirm(`Khôi phục toàn bộ hệ thống từ file "${file.name}"? (Dữ liệu hiện tại sẽ được thay thế bằng bản backup này.)`)) {
      return;
    }
    setBkBusy(true);
    setBkMsg(null);
    try {
      const text = await file.text();
      const backupJson = JSON.parse(text);
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", backupJson }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBkMsg({ ok: false, text: json.error || "Không khôi phục được file backup." });
        return;
      }
      setBkMsg({
        ok: true,
        text: `Khôi phục thành công: ${json.counts?.users || 0} tài khoản · ${json.counts?.qc || 0} QA · ${json.counts?.lab || 0} LAB · ${json.counts?.claims || 0} Claims!`,
      });
      loadAll(me?.role);
    } catch {
      setBkMsg({ ok: false, text: "File JSON không hợp lệ hoặc bị lỗi." });
    } finally {
      setBkBusy(false);
    }
  };

  // Admin Bulk Delete by Module & Date
  const [delTarget, setDelTarget] = useState("LAB_FLOW");
  const [delFrom, setDelFrom] = useState("");
  const [delTo, setDelTo] = useState("");
  const [delPreview, setDelPreview] = useState<{ matchedCount: number; label: string; breakdown: Record<string, number> } | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const checkBulkDelete = async () => {
    setDelBusy(true);
    setDelMsg(null);
    setDelPreview(null);
    try {
      const res = await fetch("/api/admin/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: delTarget, fromDate: delFrom, toDate: delTo, dryRun: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDelMsg({ ok: false, text: json.error || "Không kiểm tra được dữ liệu." });
        return;
      }
      setDelPreview(json);
    } finally {
      setDelBusy(false);
    }
  };

  const executeBulkDelete = async () => {
    const rangeLabel = delFrom || delTo ? `${delFrom || "đầu"} → ${delTo || "nay"}` : "TẤT CẢ NGÀY";
    const ok = window.confirm(
      `CẢNH BÁO: Bạn chắc chắn muốn XÓA SẠCH mục đã chọn (${rangeLabel})?\nBao gồm cả phiếu đang test, đang chờ kết quả. Thao tác sẽ đồng bộ thẳng lên Supabase!`
    );
    if (!ok) return;
    setDelBusy(true);
    setDelMsg(null);
    try {
      const res = await fetch("/api/admin/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: delTarget, fromDate: delFrom, toDate: delTo, dryRun: false }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDelMsg({ ok: false, text: json.error || "Không xóa được dữ liệu." });
        return;
      }
      setDelPreview(null);
      setDelMsg({
        ok: true,
        text: `Đã xóa ${json.deletedCount} bản ghi (${json.label}) và đồng bộ Supabase thành công!`,
      });
    } finally {
      setDelBusy(false);
    }
  };

  const [defaultPwdInfo, setDefaultPwdInfo] = useState<{ isCustom: boolean; updatedAt: string | null }>({
    isCustom: false,
    updatedAt: null,
  });
  const [bulkPass, setBulkPass] = useState("");
  const [showBulkPass, setShowBulkPass] = useState(false);
  const [bulkIncludeSelf, setBulkIncludeSelf] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [newUser, setNewUser] = useState({
    isGuest: false,
    guestAllowedViews: ["OVERVIEW", "RECORDS_OAI"] as GuestViewKey[],
    employeeCode: "",
    fullName: "",
    title: "",
    email: "",
    password: "",
    role: "QA" as UserRole,
    taskScope: "QA_OAI_MATERIAL",
    workshopIds: ["ws-input"] as string[],
    canCfa: false,
    labAccess: false,
    isActive: true,
  });
  const [showNewPass, setShowNewPass] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackTone, setFeedbackTone] = useState<"ok" | "err">("ok");
  const [revealedPass, setRevealedPass] = useState<Record<string, string>>({});

  // Edit user & permissions modal
  const [editingUser, setEditingUser] = useState<UserWithStats | null>(null);
  const [editForm, setEditForm] = useState({
    isGuest: false,
    guestAllowedViews: ["OVERVIEW", "RECORDS_OAI"] as GuestViewKey[],
    employeeCode: "",
    fullName: "",
    email: "",
    title: "",
    role: "QA" as UserRole,
    taskScope: "",
    workshopIds: [] as string[],
    canCfa: false,
    labAccess: false,
    isActive: true,
  });
  const [editBusy, setEditBusy] = useState(false);

  const notify = (text: string, tone: "ok" | "err" = "ok") => {
    setFeedbackTone(tone);
    setFeedback(text);
  };

  const applyDefaultPasswordAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextPass = bulkPass.trim();
    if (nextPass.length < 6) {
      notify("Mật khẩu mặc định mới phải từ 6 ký tự trở lên.", "err");
      return;
    }
    const targetCount = bulkIncludeSelf ? users.length : Math.max(0, users.length - 1);
    const scopeText = bulkIncludeSelf
      ? `TOÀN BỘ ${targetCount} tài khoản (kể cả Admin đang đăng nhập)`
      : `${targetCount} tài khoản (giữ nguyên mật khẩu Admin đang đăng nhập)`;
    if (
      !window.confirm(
        `Áp dụng mật khẩu mặc định mới cho ${scopeText}?\nMọi tài khoản mới tạo sau này cũng sẽ dùng mật khẩu mặc định này khi để trống ô mật khẩu.`
      )
    ) {
      return;
    }
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SET_DEFAULT_PASSWORD_ALL",
          newPassword: nextPass,
          includeSelf: bulkIncludeSelf,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || "Không thể áp dụng mật khẩu mặc định mới.", "err");
        return;
      }
      setBulkPass("");
      setRevealedPass({});
      notify(
        `Đã cập nhật mật khẩu mặc định mới và áp dụng cho ${json.updatedCount} tài khoản${json.skippedSelf ? " (giữ nguyên Admin đang đăng nhập)" : ""}!`
      );
      loadAll(me?.role);
    } catch {
      notify("Lỗi kết nối khi cập nhật mật khẩu mặc định.", "err");
    } finally {
      setBulkBusy(false);
    }
  };

  const revealPassword = async (u: UserWithStats) => {
    if (revealedPass[u.id]) {
      setRevealedPass((prev) => {
        const next = { ...prev };
        delete next[u.id];
        return next;
      });
      return;
    }
    const res = await fetch(`/api/admin/users/password?userId=${encodeURIComponent(u.id)}`);
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Không thể xem mật khẩu.", "err");
      return;
    }
    setRevealedPass((prev) => ({ ...prev, [u.id]: json.password }));
    loadAll(me?.role);
  };

  const resetToDefaultPassword = async (u: UserWithStats) => {
    if (!window.confirm(`Đặt lại tài khoản ${u.fullName} về mật khẩu mặc định hiện tại của hệ thống?`)) return;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, action: "RESET_PASSWORD" }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Không thể đặt lại mật khẩu.", "err");
      return;
    }
    setRevealedPass((prev) => ({ ...prev, [u.id]: json.resetTo }));
    notify(`Đã đặt lại mật khẩu mặc định hiện tại cho ${u.fullName}!`);
    loadAll(me?.role);
  };

  const openEditUser = (u: UserWithStats) => {
    const guestFlag = isGuestAccount(u);
    setEditingUser(u);
    setEditForm({
      isGuest: guestFlag,
      guestAllowedViews: guestFlag ? getEffectiveGuestViews(u) : ["OVERVIEW", "RECORDS_OAI"],
      employeeCode: u.employeeCode || "",
      fullName: u.fullName,
      email: u.email,
      title: u.title || "",
      role: u.role,
      taskScope: u.taskScope || "",
      workshopIds: Array.isArray(u.workshopIds) ? [...u.workshopIds] : [],
      canCfa: Boolean(u.canCfa),
      labAccess: Boolean(u.labAccess),
      isActive: u.isActive,
    });
  };

  const saveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingUser.id, ...editForm }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || "Không thể cập nhật tài khoản.", "err");
        return;
      }
      setEditingUser(null);
      notify(`Đã cập nhật phân quyền & thông tin cho ${editForm.fullName}!`);
      loadAll(me?.role);
    } catch {
      notify("Lỗi kết nối khi lưu phân quyền.", "err");
    } finally {
      setEditBusy(false);
    }
  };

  const deleteUser = async (u: UserWithStats) => {
    if (
      !window.confirm(
        `Xóa vĩnh viễn tài khoản "${u.fullName}" (${u.email})?\nCác phiếu kiểm QA / LAB cũ do tài khoản này tạo vẫn được giữ nguyên lịch sử.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Không thể xóa tài khoản.", "err");
      return;
    }
    if (editingUser?.id === u.id) setEditingUser(null);
    notify(`Đã xóa tài khoản ${u.fullName} (${u.email}).`);
    loadAll(me?.role);
  };

  const loadAll = useCallback(async (role?: UserRole) => {
    const [uRes, mRes] = await Promise.all([fetch("/api/admin/users"), fetch("/api/master")]);
    if (uRes.ok) {
      const uJson = await uRes.json();
      setUsers(uJson.users || []);
      if (uJson.defaultPasswordInfo) setDefaultPwdInfo(uJson.defaultPasswordInfo);
    }
    if (mRes.ok) setMaster(await mRes.json());
    if (role === "ADMIN") {
      const lRes = await fetch(`/api/admin/audit-logs?actorId=${actorFilter}`);
      if (lRes.ok) setLogs((await lRes.json()).logs || []);
    }
  }, [actorFilter]);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setMe(d.user);
        loadAll(d.user?.role);
      })
      .catch(() => {});
  }, [loadAll]);

  const isAdmin = me?.role === "ADMIN";

  const toggleActive = async (u: UserWithStats) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Không thể đổi trạng thái tài khoản.", "err");
      return;
    }
    loadAll(me?.role);
  };

  const toggleWorkshopInNew = (wsId: string) => {
    setNewUser((prev) => ({
      ...prev,
      workshopIds: prev.workshopIds.includes(wsId)
        ? prev.workshopIds.filter((x) => x !== wsId)
        : [...prev.workshopIds, wsId],
    }));
  };

  const toggleWorkshopInEdit = (wsId: string) => {
    setEditForm((prev) => ({
      ...prev,
      workshopIds: prev.workshopIds.includes(wsId)
        ? prev.workshopIds.filter((x) => x !== wsId)
        : [...prev.workshopIds, wsId],
    }));
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUser),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Không tạo được tài khoản", "err");
      return;
    }
    setNewUser({
      isGuest: false,
      guestAllowedViews: ["OVERVIEW", "RECORDS_OAI"],
      employeeCode: "",
      fullName: "",
      title: "",
      email: "",
      password: "",
      role: "QA",
      taskScope: "QA_OAI_MATERIAL",
      workshopIds: ["ws-input"],
      canCfa: false,
      labAccess: false,
      isActive: true,
    });
    notify(
      json.usedDefaultPassword
        ? "Đã cấp phát tài khoản mới thành công (dùng mật khẩu mặc định hiện tại)!"
        : "Đã cấp phát tài khoản mới thành công!"
    );
    loadAll(me?.role);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display flex items-center gap-2 text-2xl font-bold text-[#0f172a]">
            <ShieldCheck className="h-6 w-6 text-[#008744]" /> Quản trị Hệ thống &amp; Tài khoản
          </h1>
          <p className="text-sm text-[#475569]">
            {isAdmin
              ? "Quyền Quản trị cao nhất (Admin — Ngô Kim Thành): Xem toàn bộ Audit Log kể cả Phó Giám đốc."
              : "Chế độ xem nhân sự & cấu trúc xưởng (Audit Log hệ thống chỉ dành cho Admin)."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/admin/kpi-export"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ea580c]/30 bg-orange-50 px-3.5 py-2 text-xs font-bold text-[#c2410c] hover:bg-orange-100"
          >
            <Download className="h-3.5 w-3.5" /> Xuất KPI 15 nhân sự (.xlsx)
          </a>
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-[#e2e8f0]">
            <button onClick={() => setTab("USERS")} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${tab === "USERS" ? "bg-[#008744] text-white" : "text-[#475569]"}`}>
              <Users className="h-3.5 w-3.5" /> {users.length || 15} Tài khoản cấp phát
            </button>
            {isAdmin && (
              <button onClick={() => setTab("AUDIT")} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${tab === "AUDIT" ? "bg-[#008744] text-white" : "text-[#475569]"}`}>
                <History className="h-3.5 w-3.5" /> Audit Log (ALL)
              </button>
            )}
            <button onClick={() => setTab("MASTER")} className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${tab === "MASTER" ? "bg-[#008744] text-white" : "text-[#475569]"}`}>
              <Settings className="h-3.5 w-3.5" /> Cấu trúc Xưởng Mẫu
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedbackTone === "err"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-[#008744]/25 bg-[#ecfdf5] text-[#065f46]"
          }`}
        >
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback("")} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {tab === "USERS" && (
        <div className="space-y-4">
          {isAdmin && (
            <form
              onSubmit={applyDefaultPasswordAll}
              className="rounded-2xl border border-[#ea580c]/30 bg-orange-50/40 p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#9a3412]">
                    <KeyRound className="h-4 w-4 text-[#ea580c]" />
                    Mật khẩu mặc định hệ thống — Áp dụng cho toàn bộ tài khoản
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Đặt 1 mật khẩu mặc định mới dùng chung (đã bỏ chức năng đổi mật khẩu riêng từng người). Tài khoản mới tạo để trống ô mật khẩu sẽ tự dùng mật khẩu mặc định này.
                  </p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#9a3412] ring-1 ring-[#ea580c]/25">
                  {defaultPwdInfo.isCustom && defaultPwdInfo.updatedAt
                    ? `Đã đổi mặc định lúc ${formatDateTimeVi(defaultPwdInfo.updatedAt)}`
                    : "Đang dùng mật khẩu gốc hệ thống"}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-64">
                  <input
                    type={showBulkPass ? "text" : "password"}
                    placeholder="Nhập mật khẩu mặc định mới (≥6 ký tự)"
                    value={bulkPass}
                    onChange={(e) => setBulkPass(e.target.value)}
                    className="w-full rounded-xl border border-orange-200 bg-white py-2 pr-9 pl-3 text-xs outline-none focus:border-[#ea580c]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowBulkPass((v) => !v)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    title={showBulkPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showBulkPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={bulkIncludeSelf}
                    onChange={(e) => setBulkIncludeSelf(e.target.checked)}
                  />
                  Áp dụng cả cho tài khoản Admin đang đăng nhập
                </label>
                <button
                  type="submit"
                  disabled={bulkBusy || bulkPass.trim().length < 6}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#ea580c] px-4 py-2 text-xs font-bold text-white hover:bg-[#c2410c] disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {bulkBusy ? "Đang áp dụng..." : "Lưu & Áp dụng cho toàn bộ tài khoản"}
                </button>
              </div>
            </form>
          )}

          {isAdmin && (
            <form onSubmit={createUser} className="space-y-3 rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-[#0f172a]">Thêm tài khoản mới &amp; Cấp quyền chi tiết</div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-800">
                  <input
                    type="checkbox"
                    checked={newUser.isGuest}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setNewUser((prev) => ({
                        ...prev,
                        isGuest: checked,
                        role: checked ? "SOURCING_VIEWER" : prev.role === "SOURCING_VIEWER" ? "QA" : prev.role,
                        employeeCode: checked ? "" : prev.employeeCode,
                        guestAllowedViews:
                          checked && prev.guestAllowedViews.length === 0
                            ? ["OVERVIEW", "RECORDS_OAI"]
                            : prev.guestAllowedViews,
                      }));
                    }}
                  />
                  Tài khoản khách (Guest — không cần Mã NV)
                </label>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">
                    Mã nhân viên {newUser.isGuest ? "(Không bắt buộc)" : "*"}
                  </label>
                  <input
                    required={!newUser.isGuest}
                    placeholder={newUser.isGuest ? "Để trống = Guest" : "VD: 102611099"}
                    value={newUser.employeeCode}
                    onChange={(e) => setNewUser({ ...newUser, employeeCode: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase disabled:bg-slate-50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Họ và tên *</label>
                  <input
                    required
                    placeholder="Tên nhân sự / đơn vị khách"
                    value={newUser.fullName}
                    onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Email đăng nhập *</label>
                  <input
                    required
                    type="email"
                    placeholder="ten@tbsgroup.vn"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Chức danh hiển thị</label>
                  <input
                    placeholder="VD: Khách Sourcing / QA Mẫu"
                    value={newUser.title}
                    onChange={(e) => setNewUser({ ...newUser, title: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Mật khẩu (để trống = mặc định)</label>
                  <div className="relative">
                    <input
                      type={showNewPass ? "text" : "password"}
                      placeholder="Mặc định hệ thống"
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 py-2 pr-8 pl-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass((v) => !v)}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showNewPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {newUser.isGuest ? (
                <div className="space-y-3">
                  <GuestViewsPicker
                    value={newUser.guestAllowedViews}
                    onChange={(next) => setNewUser((prev) => ({ ...prev, guestAllowedViews: next }))}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <label className="text-[11px] font-bold text-slate-600">Trạng thái ban đầu:</label>
                      <select
                        value={newUser.isActive ? "ACTIVE" : "LOCKED"}
                        onChange={(e) => setNewUser({ ...newUser, isActive: e.target.value === "ACTIVE" })}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="ACTIVE">Hoạt động ngay</option>
                        <option value="LOCKED">Tạm khóa</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={newUser.guestAllowedViews.length === 0}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" /> Cấp tài khoản khách
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 lg:grid-cols-12">
                  <div className="lg:col-span-4">
                    <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Vai trò chính (RBAC)</label>
                    <select
                      value={newUser.role}
                      onChange={(e) => {
                        const role = e.target.value as UserRole;
                        const preset = getRolePreset(role);
                        setNewUser((prev) => ({
                          ...prev,
                          role,
                          taskScope: preset.taskScope,
                          workshopIds: preset.workshopIds,
                          canCfa: preset.canCfa,
                          labAccess: preset.labAccess,
                          isGuest: preset.isGuest !== undefined ? preset.isGuest : prev.isGuest,
                          guestAllowedViews: role === "SOURCING_VIEWER" ? ["OVERVIEW", "RECORDS_OAI"] : prev.guestAllowedViews,
                        }));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="QA">Nhân viên QA</option>
                      <option value="QA_LAB">Nhân viên LAB</option>
                      <option value="LAB_MANAGER">Trưởng phòng LAB</option>
                      <option value="CLAIMS_MANAGER">Claims &amp; Kiểm soát Đầu vào</option>
                      <option value="SOURCING_VIEWER">Khách / Sourcing (Guest — tự chọn mục xem)</option>
                      <option value="DIRECTOR">PGĐ QLCL (Read-only)</option>
                      <option value="ADMIN">Admin (Toàn quyền)</option>
                    </select>
                  </div>

                  <div className="lg:col-span-5">
                    <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Phạm vi công việc chi tiết (Task Scope)</label>
                    <select
                      value={newUser.taskScope}
                      onChange={(e) => setNewUser({ ...newUser, taskScope: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <TaskScopeOptions />
                    </select>
                    {newUser.taskScope && TASK_SCOPE_LABELS[newUser.taskScope as TaskScope] && (
                      <div className="mt-1 text-[10px] font-medium text-[#065f46]">
                        → {TASK_SCOPE_LABELS[newUser.taskScope as TaskScope]}
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-3">
                    <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Trạng thái ban đầu</label>
                    <select
                      value={newUser.isActive ? "ACTIVE" : "LOCKED"}
                      onChange={(e) => setNewUser({ ...newUser, isActive: e.target.value === "ACTIVE" })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="ACTIVE">Hoạt động ngay</option>
                      <option value="LOCKED">Tạm khóa</option>
                    </select>
                  </div>

                  <div className="lg:col-span-8">
                    <div className="mb-1 text-[10px] font-bold text-slate-600 uppercase">Xưởng được phép truy cập (Workshops)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(master?.workshops || []).map((ws) => {
                        const active = newUser.workshopIds.includes(ws.id);
                        return (
                          <button
                            key={ws.id}
                            type="button"
                            onClick={() => toggleWorkshopInNew(ws.id)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                              active
                                ? "border-[#008744] bg-[#ecfdf5] text-[#065f46]"
                                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                            }`}
                          >
                            {ws.code} — {ws.name.split(" (")[0]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-2 lg:col-span-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={newUser.canCfa}
                          onChange={(e) => setNewUser({ ...newUser, canCfa: e.target.checked })}
                        />
                        Quyền CFA (AQL)
                      </label>
                      <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={newUser.labAccess}
                          onChange={(e) => setNewUser({ ...newUser, labAccess: e.target.checked })}
                        />
                        Truy cập LAB
                      </label>
                    </div>
                    <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d]">
                      <Plus className="h-4 w-4" /> Cấp tài khoản
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-xs">
                <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
                  <tr>
                    <th className="px-4 py-3">Nhân sự / Khách</th>
                    <th className="px-4 py-3">Phân quyền chi tiết</th>
                    <th className="px-4 py-3 text-right">Hôm nay</th>
                    <th className="px-4 py-3">KPI Tự động</th>
                    <th className="px-4 py-3 text-right">RFT TB</th>
                    <th className="px-4 py-3 text-center">Bất thường</th>
                    {isAdmin && <th className="px-4 py-3 text-center">Mật khẩu (Admin)</th>}
                    <th className="px-4 py-3 text-center">Trạng thái &amp; Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = u.id === me?.id;
                    const wsCodes = (u.workshopIds || [])
                      .map((id) => master?.workshops.find((w) => w.id === id)?.code || id)
                      .filter(Boolean);
                    return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          {u.avatarUrl ? (
                            <img src={u.avatarUrl} alt={u.fullName} className="h-8 w-8 rounded-full border border-[#008744]/30 bg-white object-cover object-top" />
                          ) : (
                            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold ${
                              u.isGuest || !u.employeeCode ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-[#065f46]"
                            }`}>
                              {u.employeeCode ? u.employeeCode.slice(-2) : "KH"}
                            </span>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5 font-bold text-[#0f172a]">
                              <span>{u.fullName}</span>
                              {(u.isGuest || !u.employeeCode) && (
                                <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-extrabold text-blue-800 uppercase">Guest</span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {u.employeeCode ? `${u.employeeCode} · ` : ""}{u.email}
                            </div>
                            {u.title && <div className="text-[10px] text-slate-400">{u.title}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {isGuestAccount(u) ? (
                          <div className="space-y-1">
                            <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-800">
                              Khách — chỉ xem ({getEffectiveGuestViews(u).length} mục)
                            </span>
                            <div className="flex max-w-[260px] flex-wrap gap-1">
                              {getEffectiveGuestViews(u).map((vk) => {
                                const opt = GUEST_VIEW_OPTIONS.find((o) => o.key === vk);
                                return (
                                  <span key={vk} className="rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 ring-1 ring-blue-100">
                                    {opt?.shortLabel || vk}
                                  </span>
                                );
                              })}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Bấm &quot;Sửa quyền&quot; để chọn / bỏ từng mục
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-1">
                              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                u.role === "ADMIN" ? "bg-[#0f172a] text-white" :
                                u.role === "DIRECTOR" ? "bg-[#ecfdf5] text-[#065f46]" :
                                u.role === "CLAIMS_MANAGER" ? "bg-[#fef3c7] text-[#92400e]" :
                                "bg-slate-100 text-slate-700"
                              }`}>
                                {ROLE_LABELS[u.role]}
                              </span>
                              {u.canCfa && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">CFA</span>
                              )}
                              {u.labAccess && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">LAB</span>
                              )}
                            </div>
                            {u.taskScope && (
                              <div className="mt-1 max-w-[240px] truncate text-[10px] text-slate-500" title={TASK_SCOPE_LABELS[u.taskScope]}>
                                {u.taskScope}
                              </div>
                            )}
                            {wsCodes.length > 0 && (
                              <div className="mt-0.5 text-[10px] font-semibold text-slate-400">
                                Xưởng: {wsCodes.join(" · ")}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#008744] tabular-nums">{u.stats.todayCount ?? 0}</td>
                      <td className="px-4 py-3 text-[11px] font-semibold text-slate-800">
                        {u.stats.kpiSummary || `${u.stats.qcTickets}/${u.stats.cfaTickets}/${u.stats.labReports}`}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">{u.stats.avgRftPct !== null ? formatPct(u.stats.avgRftPct) : "—"}</td>
                      <td className="px-4 py-3 text-center">
                        {u.stats.suspiciousEdits > 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-700">
                            <AlertTriangle className="h-3 w-3" /> {u.stats.suspiciousEdits}
                          </span>
                        ) : "0"}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-center">
                          <div className="flex flex-col items-center gap-1">
                            {revealedPass[u.id] ? (
                              <span className="rounded bg-[#fef3c7] px-2 py-0.5 font-mono text-[11px] font-bold text-[#92400e]">
                                {revealedPass[u.id]}
                              </span>
                            ) : (
                              <span className={`text-[10px] font-bold ${u.passwordChangedAt ? "text-[#008744]" : "text-slate-400"}`}>
                                {u.passwordChangedAt ? "Tự đổi riêng" : "Mặc định"}
                              </span>
                            )}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => revealPassword(u)}
                                title={revealedPass[u.id] ? "Ẩn mật khẩu" : "Xem mật khẩu hiện tại"}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-[#0f172a] hover:bg-slate-50"
                              >
                                {revealedPass[u.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                {revealedPass[u.id] ? "Ẩn" : "Xem"}
                              </button>
                              <button
                                type="button"
                                onClick={() => resetToDefaultPassword(u)}
                                title="Đặt lại về mật khẩu mặc định hiện tại"
                                className="inline-flex items-center gap-0.5 rounded-lg border border-[#ea580c]/30 bg-[#fff7ed] px-2 py-1 text-[10px] font-bold text-[#c2410c] hover:bg-[#ffedd5]"
                              >
                                <RotateCcw className="h-3 w-3" /> Reset
                              </button>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3 text-center">
                        <div className="flex flex-col items-center gap-1.5">
                          {isAdmin && !isSelf ? (
                            <button onClick={() => toggleActive(u)} className={`rounded-full px-3 py-0.5 text-[10px] font-bold ${u.isActive ? "bg-[#ecfdf5] text-[#065f46]" : "bg-rose-100 text-rose-700"}`}>
                              {u.isActive ? "Hoạt động" : "Đã khóa"}
                            </button>
                          ) : (
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${u.isActive ? "bg-[#ecfdf5] text-[#065f46]" : "bg-rose-100 text-rose-700"}`}>
                              {u.isActive ? "Hoạt động" : "Đã khóa"}
                            </span>
                          )}
                          {isAdmin && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditUser(u)}
                                title="Sửa thông tin & phân quyền chi tiết"
                                className="inline-flex items-center gap-0.5 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100"
                              >
                                <Edit3 className="h-3 w-3" /> Sửa quyền
                              </button>
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={() => deleteUser(u)}
                                  title="Xóa tài khoản"
                                  className="inline-flex items-center gap-0.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3 w-3" /> Xóa
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "AUDIT" && isAdmin && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e2e8f0] bg-white p-3.5">
            <span className="text-xs font-bold text-[#0f172a]">
              Log chi tiết (Đăng nhập / Đăng xuất / Tự thoát 45p / Up ảnh / Chỉnh sửa / Nhắc nhở / Retest):
            </span>
            <select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold">
              <option value="ALL">Tất cả người dùng</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>)}
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-[#f8fafc] font-bold text-[#475569] uppercase">
                  <tr>
                    <th className="px-4 py-3">Thời gian</th>
                    <th className="px-4 py-3">Người thao tác</th>
                    <th className="px-4 py-3">Phân hệ / Hành động</th>
                    <th className="px-4 py-3">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDateTimeVi(l.createdAt)}</td>
                      <td className="px-4 py-3"><b className="text-[#0f172a]">{l.actorName}</b><div className="text-[10px] font-bold text-[#008744]">{l.actorRole}</div></td>
                      <td className="px-4 py-3"><span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-bold">{l.entityType}</span><span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 font-bold text-[#065f46]">{l.action}</span></td>
                      <td className="px-4 py-3 text-[#475569]">{l.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "MASTER" && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          {master?.workshops.map((w) => (
            <div key={w.id} className="rounded-2xl border border-[#e2e8f0] bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="rounded bg-[#008744] px-2 py-0.5 text-[10px] font-bold text-white">{w.code}</span>
                <span className="text-[11px] font-bold text-[#ea580c]">KPI ≤ {w.defectTargetPct}%</span>
              </div>
              <h3 className="mt-1.5 text-sm font-bold text-[#0f172a]">{w.name}</h3>
              {w.ownerNames && <div className="mt-1 text-[10px] font-semibold text-[#065f46]">PT: {w.ownerNames}</div>}
              <div className="mt-2.5 space-y-1 text-xs">
                {master.lines.filter((l) => l.workshopId === w.id).map((l) => (
                  <div key={l.id} className="rounded-lg bg-[#f8fafc] px-2.5 py-1.5 font-medium">{l.code} — {l.name}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Admin-only Bulk Delete Panel (by module & date, including pending/in-progress!) */}
      {me?.role === "ADMIN" && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display flex items-center gap-2 text-base font-bold text-rose-900">
                <Trash2 className="h-5 w-5 text-rose-600" />
                Dọn / Xóa dữ liệu hàng loạt theo mục &amp; ngày (Chỉ Admin)
              </h2>
              <p className="text-xs text-rose-800/80">
                Xóa được tất cả trạng thái — kể cả mẫu đang test, chờ kết quả, Prop 65, RSL, Tân cắt liệu. Để trống ngày để xóa toàn bộ mục đó.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-700">Mục cần xóa</label>
              <select
                value={delTarget}
                onChange={(e) => {
                  setDelTarget(e.target.value);
                  setDelPreview(null);
                }}
                className="w-full rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-slate-900"
              >
                <option value="QA">QA — Tất cả phiếu kiểm QA</option>
                <option value="LAB_ALL">LAB — Tất cả (gồm đang test, chờ KQ, Prop 65, RSL, Tân)</option>
                <option value="LAB_FLOW">LAB — Chỉ luồng 3.1 / 3.2 (gồm đang test &amp; chờ KQ)</option>
                <option value="PROP65">Prop 65 — Báo cáo Prop 65</option>
                <option value="RSL">RSL — Báo cáo RSL</option>
                <option value="TAN_CUT">Tân — Ghi nhận cắt liệu</option>
                <option value="CLAIMS">Claims — Khách hàng</option>
                <option value="CFA">CFA — Phiếu kiểm hàng AQL</option>
                <option value="CAP">CAP — Báo cáo CAP</option>
                <option value="RECYCLE">Tái chế — Tổng hợp tái chế</option>
                <option value="ALL">⚠️ TOÀN BỘ dữ liệu giao dịch (giữ nguyên 15 tài khoản &amp; mã lỗi)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">Từ ngày (tùy chọn)</label>
              <input
                type="date"
                value={delFrom}
                onChange={(e) => {
                  setDelFrom(e.target.value);
                  setDelPreview(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-700">Đến ngày (tùy chọn)</label>
              <input
                type="date"
                value={delTo}
                onChange={(e) => {
                  setDelTo(e.target.value);
                  setDelPreview(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={delBusy}
              onClick={checkBulkDelete}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Kiểm tra số lượng sẽ xóa
            </button>
            <button
              type="button"
              disabled={delBusy}
              onClick={executeBulkDelete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa dữ liệu đã chọn
            </button>
            {delPreview && (
              <span className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
                Tìm thấy {delPreview.matchedCount} bản ghi khớp ({Object.entries(delPreview.breakdown).map(([k, v]) => `${k}: ${v}`).join(" · ") || "0"})
              </span>
            )}
          </div>

          {delMsg && (
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                delMsg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-100 text-rose-800"
              }`}
            >
              {delMsg.text}
            </div>
          )}
        </div>
      )}

      {/* Admin Backup / Restore / Google Drive 5 TB */}
      {isAdmin && (
        <div className="rounded-2xl border border-[#008744]/25 bg-emerald-50/40 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#065f46]">
                Sao lưu &amp; Khôi phục dữ liệu (Google Drive 5 TB)
              </h2>
              <p className="text-xs text-slate-600">
                Tự động sao lưu mỗi <strong>30 phút</strong> khi có thay đổi (qua trigger Apps Script trong <code>docs/GOOGLE_DRIVE_SCRIPT.gs</code> + tự đẩy nền mỗi khung 30 phút) và dự phòng hằng ngày lúc 23:00.
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            <a
              href="/api/admin/backup"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#008744]" /> Tải Backup JSON về máy
            </a>
            <button
              type="button"
              disabled={bkBusy}
              onClick={backupToGDrive}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50"
            >
              {bkBusy ? "Đang xử lý..." : "Sao lưu lên Google Drive ngay"}
            </button>
            <button
              type="button"
              disabled={bkBusy}
              onClick={offloadPhotosToGDrive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2 text-xs font-bold text-[#c2410c] hover:bg-orange-100 disabled:opacity-50"
            >
              Chuyển ảnh cũ sang Google Drive
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100">
              Khôi phục từ file Backup (.json)
              <input
                type="file"
                accept=".json,application/json"
                disabled={bkBusy}
                onChange={handleRestoreFile}
                className="sr-only"
              />
            </label>
          </div>

          {bkMsg && (
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                bkMsg.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-100 text-rose-800"
              }`}
            >
              {bkMsg.text}{" "}
              {bkMsg.url && (
                <a href={bkMsg.url} target="_blank" rel="noreferrer" className="ml-1 underline">
                  Mở trên Drive
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Edit User & Detailed Permissions Modal */}
      {isAdmin && editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => !editBusy && setEditingUser(null)}
        >
          <form
            onSubmit={saveEditUser}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display flex items-center gap-2 text-base font-bold text-[#0f172a]">
                  <Edit3 className="h-4 w-4 text-blue-600" />
                  Sửa thông tin &amp; Phân quyền chi tiết
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {editingUser.fullName} ({editingUser.email}) — thay đổi sẽ có hiệu lực ở lần đăng nhập kế tiếp của tài khoản này.
                </p>
              </div>
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-blue-900">
                <input
                  type="checkbox"
                  checked={editForm.isGuest}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEditForm((prev) => ({
                      ...prev,
                      isGuest: checked,
                      role: checked ? "SOURCING_VIEWER" : prev.role === "SOURCING_VIEWER" ? "QA" : prev.role,
                      guestAllowedViews:
                        checked && prev.guestAllowedViews.length === 0
                          ? ["OVERVIEW", "RECORDS_OAI"]
                          : prev.guestAllowedViews,
                    }));
                  }}
                />
                Tài khoản khách (Guest — không bắt buộc Mã nhân viên)
              </label>
              {editForm.isGuest && (
                <span className="rounded bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                  Mã NV có thể để trống
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">
                  Mã nhân viên {editForm.isGuest ? "(Không bắt buộc)" : "*"}
                </label>
                <input
                  required={!editForm.isGuest}
                  placeholder={editForm.isGuest ? "Để trống = Guest" : "VD: 102611099"}
                  value={editForm.employeeCode}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, employeeCode: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase outline-none focus:border-[#008744]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Họ và tên *</label>
                <input
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#008744]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Email đăng nhập *</label>
                <input
                  required
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#008744]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Chức danh hiển thị</label>
                <input
                  value={editForm.title}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="VD: QA Mẫu / Khách Sourcing"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#008744]"
                />
              </div>
            </div>

            {editForm.isGuest ? (
              <div className="space-y-3">
                <GuestViewsPicker
                  value={editForm.guestAllowedViews}
                  onChange={(next) => setEditForm((prev) => ({ ...prev, guestAllowedViews: next }))}
                />
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-[11px] font-bold text-slate-600">Trạng thái tài khoản:</label>
                  <select
                    value={editForm.isActive ? "ACTIVE" : "LOCKED"}
                    disabled={editingUser.id === me?.id}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, isActive: e.target.value === "ACTIVE" }))}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold disabled:bg-slate-100"
                  >
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="LOCKED">Đã khóa</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-[10px] font-bold text-slate-600 uppercase">Vai trò chính (RBAC)</label>
                    <button
                      type="button"
                      onClick={() => {
                        const preset = getRolePreset(editForm.role);
                        setEditForm((prev) => ({
                          ...prev,
                          taskScope: preset.taskScope,
                          workshopIds: preset.workshopIds,
                          canCfa: preset.canCfa,
                          labAccess: preset.labAccess,
                          isGuest: preset.isGuest !== undefined ? preset.isGuest : prev.isGuest,
                          guestAllowedViews: editForm.role === "SOURCING_VIEWER" ? ["OVERVIEW", "RECORDS_OAI"] : prev.guestAllowedViews,
                        }));
                      }}
                      className="text-[10px] font-bold text-blue-700 hover:underline"
                    >
                      Áp dụng mẫu theo vai trò
                    </button>
                  </div>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, role: e.target.value as UserRole }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="QA">Nhân viên QA</option>
                    <option value="QA_LAB">Nhân viên LAB</option>
                    <option value="LAB_MANAGER">Trưởng phòng LAB</option>
                    <option value="CLAIMS_MANAGER">Claims &amp; Kiểm soát Đầu vào</option>
                    <option value="SOURCING_VIEWER">Khách / Sourcing (Guest — tự chọn mục xem)</option>
                    <option value="DIRECTOR">PGĐ QLCL (Read-only)</option>
                    <option value="ADMIN">Admin (Toàn quyền)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">Trạng thái tài khoản</label>
                  <select
                    value={editForm.isActive ? "ACTIVE" : "LOCKED"}
                    disabled={editingUser.id === me?.id}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, isActive: e.target.value === "ACTIVE" }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold disabled:bg-slate-100"
                  >
                    <option value="ACTIVE">Hoạt động</option>
                    <option value="LOCKED">Đã khóa</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[10px] font-bold text-slate-600 uppercase">
                    Phạm vi công việc chi tiết (Task Scope)
                  </label>
                  <select
                    value={editForm.taskScope}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, taskScope: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <TaskScopeOptions />
                  </select>
                  {editForm.taskScope && TASK_SCOPE_LABELS[editForm.taskScope as TaskScope] && (
                    <div className="mt-1 text-[10px] font-medium text-[#065f46]">
                      → {TASK_SCOPE_LABELS[editForm.taskScope as TaskScope]}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1 text-[10px] font-bold text-slate-600 uppercase">Xưởng được phép truy cập (Workshops)</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(master?.workshops || []).map((ws) => {
                      const active = editForm.workshopIds.includes(ws.id);
                      return (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => toggleWorkshopInEdit(ws.id)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? "border-[#008744] bg-[#ecfdf5] text-[#065f46]"
                              : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                          }`}
                        >
                          {ws.code} — {ws.name.split(" (")[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs sm:col-span-2">
                  <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editForm.canCfa}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, canCfa: e.target.checked }))}
                    />
                    Quyền CFA (AQL)
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={editForm.labAccess}
                      onChange={(e) => setEditForm((prev) => ({ ...prev, labAccess: e.target.checked }))}
                    />
                    Truy cập LAB
                  </label>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div>
                {editingUser.id !== me?.id && (
                  <button
                    type="button"
                    disabled={editBusy}
                    onClick={() => deleteUser(editingUser)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Xóa tài khoản này
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={editBusy}
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={editBusy || (editForm.isGuest && editForm.guestAllowedViews.length === 0)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#008744] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803d] disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {editBusy ? "Đang lưu..." : "Lưu phân quyền"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
